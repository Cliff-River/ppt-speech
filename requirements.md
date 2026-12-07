# 试听逐词跟随改造方案（WordBoundary 精准高亮）

- 状态：已实施（2026-12-07）
- 关联：`docs/adr/0005-voice-preview.md`、`ppt-speech-python/docs/api.md`、`docs/spec.md`
- 目标页面：`/new`（新建任务页）语音试听面板

## 1. 问题

当前播放时的高亮由前端按 `currentTime / duration` 等比映射到字符数，属于「估算」：

- 语速受标点、数字、英文缩写、停顿影响，字符与时间不成线性关系，偏移会持续累积，句中后段明显不同步。
- 只能做到「一个字符一个字符」推进，无法像 Edge 阅读模式那样按词推进（英文按单词、中文按词）。
- 音频 `duration` 在部分浏览器/编码下可能短暂为 `Infinity` 或 `0`，届时完全不高亮。

根因是前端拿不到时间轴信息，而不是算法精度问题。正确的做法是让合成环节把词级时间戳一并返回。

## 2. 可行性依据（已核对本地依赖）

`edge-tts` 7.2.8 的 `Communicate` 支持词边界事件，但**默认不是词级**：

```python
Communicate(..., boundary: Literal["WordBoundary", "SentenceBoundary"] = "SentenceBoundary")
```

`stream()` 逐条产出两类分片：

```python
{"type": "audio", "data": b"..."}
{"type": "WordBoundary", "offset": <ticks>, "duration": <ticks>, "text": "<词或单词>"}
```

- `offset` / `duration` 单位为 100 纳秒（ticks），`TICKS_PER_SECOND = 10_000_000`，换算毫秒为 `ticks / 10_000`。
- 库内部用 CBR 字节数做 `offset_compensation`，已修正长文本的偏移漂移。
- 当前 `text_to_mp3()` 使用 `communicate.save()`，只落音频、丢弃全部 metadata，因此前端拿不到任何时间轴 —— 这正是本次要改的地方。

**结论：服务端可以把「MP3 + 词时间戳」一次合成返回，前端按时间戳切词即可实现逐词跟随。**

## 3. 目标与非目标

目标：

1. 播放时逐词高亮：英文按单词、中文按 Edge 返回的词单元，切换与音频误差不超过 120ms。
2. 文本中未朗读部分、标点与空白保持原样显示，不因切词丢失字符。
3. 无词边界数据时自动降级，不出现空白高亮或报错。
4. 同一次试听重复播放不再请求后端。

非目标：

- 不做逐字卡拉 OK 级的音素级对齐。
- 不做进度条拖动/断点续播（当前试听无进度条）。
- 不改任务合成（PPT 配音）链路。

## 4. 方案对比

| 方案 | 做法 | 结论 |
| --- | --- | --- |
| A. 服务端返回词时间戳（推荐） | 后端 `stream(boundary="WordBoundary")` 收集音频与词边界，随音频一起返回 | 精度由 Edge 保证，前端只做时间轴查表，首选 |
| B. 前端字符比例估算（现状） | `currentTime / duration × 字符数` | 偏差累积，且无法按词，淘汰 |
| C. 浏览器 Web Speech API | `speechSynthesis.onboundary` | 音色不是 Edge 音色，试听结果失真，淘汰 |
| D. 前端强制对齐 | 本地 ASR / 对齐模型 | 体积与复杂度远超收益，淘汰 |

## 5. 接口设计（推荐方案 A）

改造现有 `POST /api/v1/voices/preview`，响应由裸 MP3 改为 JSON，一次请求同时拿到音频与时间轴。

请求（不变）：`multipart/form-data`，`text`（≤500 字符）、`voice_name`、`speech_rate`。

成功响应 `200 application/json`：

```json
{
  "content_type": "audio/mpeg",
  "audio_base64": "SUQzBAAAAAAAI1RTU0UAAAA...",
  "duration_ms": 5120,
  "boundary": "word",
  "words": [
    { "text": "生活", "offset_ms": 0, "duration_ms": 320 },
    { "text": "就像", "offset_ms": 320, "duration_ms": 260 },
    { "text": "海洋", "offset_ms": 580, "duration_ms": 340 }
  ]
}
```

字段约定：

| 字段 | 说明 |
| --- | --- |
| `audio_base64` | MP3 的 Base64（不带 data URL 前缀），前端解码为 `Uint8Array` 后构造 `Blob` |
| `duration_ms` | 音频总时长（取最大 `offset_ms + duration_ms`，用于降级估算与进度上限） |
| `boundary` | `"word"` 表示有词边界；`"none"` 表示服务未返回词边界，前端走降级 |
| `words[].text` | Edge 返回的词单元，中文可能是词或短语，英文是单词，可能不含标点 |
| `words[].offset_ms` | 该词开始朗读的时间（相对音频起点） |
| `words[].duration_ms` | 该词持续时间，可用于校验或做淡出效果 |

错误响应沿用现有形状 `{"code","detail"}` 与状态码（400 `empty_text`、422 `text_too_long` / `invalid_config`、502 `tts_unavailable`、500 `preview_failed`）。

选择 JSON + Base64 而不是其他形态的理由：

- **单请求原子性**：音频与时间轴必然来自同一次合成，不会出现「词表与音频不是同一版本」的错配。
- **无临时文件生命周期**：不需要为试听音频设计 TTL、清理任务与 Range 请求支持。
- **体积可控**：试听上限 500 字符，48kbps MP3 约 1MB 量级，Base64 膨胀约 33%，仍在数百 KB~1.5MB 区间，一次性 `JSON.parse` 可接受。

已排除的备选：响应头携带词表（超长超 header 限制）、`multipart/form-data` 响应（需手写 boundary 拼装，收益仅是省 33% 体积）、两段式「POST 取词表 + GET 取音频」（多一次往返且引入临时文件管理）。

## 6. 后端实现要点

1. `ppt_speech/core/tts_client.py` 新增 `text_to_mp3_with_words(text, save_path, voice_name, speech_rate, max_retries) -> list[WordBoundary]`：
   - 复用现有语速校验、`normalize_voice_name`、指数退避重试与半成品清理逻辑（把重试骨架抽成内部生成器，`text_to_mp3` 与新增函数共用，保持 `text_to_mp3` 行为不变）。
   - 每次尝试 `Communicate(text, full_voice, rate=speech_rate, boundary="WordBoundary")`，遍历 `stream()`：`audio` 分片追加写入文件并累计字节；`WordBoundary` 分片收集 `{text, offset, duration}`。
   - 失败重试时同时丢弃已写入音频与该次收集的词表，避免重试后时间轴与音频错位。
   - 若整个流未产出任何 `WordBoundary`，返回空列表（不是错误）。
2. 服务端路由 `preview_voice` 改为读取临时 MP3、Base64 编码后返回 JSON；`duration_ms` 取词表末项 `offset+duration`，词表为空时回退到 MP3 时长（可用 `mutagen` 或直接置 0 由前端降级）。
3. `offset`/`duration` 统一在服务端换算为毫秒整数，前端不再关心 ticks 单位。
4. 保留 `_PREVIEW_TEXT_MAX_LENGTH = 500`、`Cache-Control` 语义（改为 JSON 后置 `no-store` 于响应头），响应完成后删除临时文件。

## 7. 前端实现要点

数据流：

1. `lib/api/voice.api.ts`：`previewVoice` 改为 `previewVoiceTimed(params, signal)`，返回 `{ blob, words, durationMs, boundary } | { error }`；Base64 解码用一次 `atob` + `Uint8Array`，构造 `Blob` 后 `URL.createObjectURL`。
2. `lib/utils/voicePreview.ts` 新增切词工具 `buildPreviewSegments(text, words)`：
   - 按 `words` 顺序在原文中从「上一个匹配结束位置」向后 `indexOf` 定位，保证重复词不错位；
   - 产出片段数组 `{ text, wordIndex | null }`，词间空白、标点、换行作为 `wordIndex = null` 的片段原样保留；
   - 任一词匹配失败 → 返回 `null`，整体降级。
3. 播放对齐（`VoicePreview.tsx`）：
   - `requestAnimationFrame` 循环读取 `audio.currentTime * 1000`，用**单调指针**向后推进词索引（时间回退时重置为 0），词索引不变则不 `setState`，保证每词最多一次渲染；
   - 当前词索引 = 满足 `offset_ms <= t` 的最后一个词；
   - 播放结束、停止、切换语音、卸载时取消 rAF、复位索引、回收 Blob URL。
4. 渲染：
   - 播放态仍为灰底只读面板（保留现状）；
   - 已读片段 `text-default-400`，当前词 `bg-primary/20 text-foreground rounded px-0.5`，未读片段 `text-foreground`；
   - 光标弱化为当前词高亮块（更接近 Edge），保留 `prefers-reduced-motion` 下无闪烁。
5. 降级：`boundary === "none"`、`words` 为空或 `buildPreviewSegments` 返回 `null` 时，沿用现有「字符比例 + 光标」实现，并在不打扰用户的前提下保持可用。
6. 重播缓存：以 `text + voiceName + speechRate` 为键，在组件内保存最近一次的 `{ blobUrl, words }`；再次点击试听直接复用，不重新合成（切换语音或文本变化即失效）。

## 8. 边界与异常

- 词表首词 `offset_ms > 0`（开头有静音）：首词之前维持「未开始」态，光标停在第一个词。
- Edge 返回的词单元与原文标点不完全一致（如英文词去掉逗号）：切词定位按词文本匹配，标点留在非词片段。
- 中文分词粒度由 Edge 决定，可能出现 1 字词或 2~4 字词，前端不做二次拆分。
- 同一文本中重复词（如 "the ... the"）：顺序定位避免跳词。
- TTS 返回 429/403/无音频：仍走既有重试与 `502 tts_unavailable`，属于外部网络波动，不改判定逻辑。
- 500 字符上限不变；若后续放宽，需重新评估 Base64 响应体积。

## 9. 测试与验收

后端：

- mock `Communicate.stream` 依次产出 `audio` 与多条 `WordBoundary`，断言：JSON 结构、Base64 可解码为原字节、`offset`/`duration` 毫秒换算正确、`boundary="word"`。
- 流无 `WordBoundary` 时 `boundary="none"`、`words=[]`、仍返回音频。
- 重试失败/429/无音频映射为 `502 tts_unavailable`，且临时文件被清理。

前端：

- `buildPreviewSegments`：英文按单词、中文按词、重复词、含标点与换行、匹配失败返回 `null`（表驱动单测）。
- `VoicePreview`：mock 返回固定词表，驱动假音频 `currentTime` 逐点推进，断言高亮词序列与给定时间轴一致；无词表时走字符降级；停止/结束/卸载时 rAF 取消与 Blob 回收。
- 浏览器实测：真实合成后采样 `currentTime` 与当前高亮词，验证英文逐词、中文逐词，切换误差 ≤ 120ms，控制台 0 错误。

验收标准：

1. 英文句子播放时高亮按单词前进，不再出现字符级滑动。
2. 中文高亮单元与 Edge 返回词单元一致，句中段不出现明显超前/滞后。
3. 无词边界时页面可用且不报错。
4. 重复播放同一条试听不产生新的合成请求。
5. lint / 单测 / build / 覆盖率门全部通过。

## 10. 文档同步

- `ppt-speech-python/docs/api.md`：`POST /api/v1/voices/preview` 响应由 `audio/mpeg` 改为 JSON，补字段表与示例。
- `docs/spec.md`：更新试听「逐词跟随」与降级描述。
- `docs/adr/0005-voice-preview.md`：追加「后续演进」章节——试听响应由裸 MP3 改为 JSON（音频 Base64 + 词边界），说明原因与体积取舍；不重写原决策。
- 若实现中确定引入 Base64 响应形态，视为跨端契约变更，按规范在 ADR 索引登记状态。
