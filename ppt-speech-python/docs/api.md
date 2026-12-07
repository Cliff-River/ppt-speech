# API 文档

基路径：`/api/v1`。统一错误响应：`{"code": "<错误码>", "detail": "<说明>"}`。

交互式文档：服务启动后访问 `http://<host>:<port>/docs`（Swagger）或 `/redoc`。

## 端点总览

| 方法 | 路径 | 说明 | 成功状态码 |
| --- | --- | --- | --- |
| POST | `/api/v1/tasks` | 上传 pptx 创建处理任务 | 202 |
| GET | `/api/v1/tasks/{task_id}/progress` | SSE 实时进度流 | 200 |
| GET | `/api/v1/tasks/{task_id}` | 查询任务状态 | 200 |
| GET | `/api/v1/tasks/{task_id}/result` | 下载结果 pptx | 200 |
| GET | `/api/v1/tasks` | 列出任务（支持 `ids` 过滤） | 200 |
| GET | `/api/v1/tasks/progress` | 多任务 SSE 实时进度流（`ids` 过滤） | 200 |
| GET | `/api/v1/health` | 健康检查 | 200 |
| GET | `/api/v1/voices` | 列出 Edge TTS 可用语音 | 200 |
| POST | `/api/v1/voices/preview` | 合成短文本并返回试听音频与词时间戳 | 200 |

---

## POST /api/v1/tasks

上传 pptx 文件并创建后台处理任务。

**请求**：`multipart/form-data`

| 字段 | 类型 | 必填 | 默认 | 说明 |
| --- | --- | --- | --- | --- |
| `file` | file | 是 | — | `.pptx` 文件 |
| `voice_name` | string | 否 | `zh-CN-XiaoxiaoNeural` | Edge TTS 语音名称 |
| `speech_rate` | string | 否 | `+0%` | 语速，格式 `[+-]数字%` |
| `auto_advance` | string | 否 | `true` | 是否启用音频后自动翻页（`true`/`false`） |
| `auto_advance_delay` | string | 否 | `2.0` | 自动翻页额外延迟秒数 |

**成功响应** `202`：
```json
{
  "task_id": "550e8400-e29b-41d4-a716-446655440000",
  "status": "PENDING",
  "progress_url": "/api/v1/tasks/550e8400-.../progress",
  "result_url": "/api/v1/tasks/550e8400-.../result"
}
```

**错误**：
| 状态码 | code | 触发条件 |
| --- | --- | --- |
| 400 | `missing_file` | 未上传文件或文件为空 |
| 413 | `too_large` | 超过 `MAX_UPLOAD_MB`（默认 100MB） |
| 422 | `invalid_file_type` | 非 `.pptx` 文件 |
| 422 | `invalid_config` | `voice_name`/`speech_rate`/`auto_advance_delay` 非法 |

---

## GET /api/v1/tasks/{task_id}/progress

SSE 实时进度流。`Content-Type: text/event-stream`。

**事件格式**：`data: <ProgressEvent JSON>\n\n`；心跳：`: keepalive\n\n`（默认 15s）。

```json
{
  "task_id": "550e8400-...",
  "status": "PROCESSING",
  "stage": "SYNTHESIZING",
  "slide_idx": 2,
  "total_slides": 5,
  "percent": 30.0,
  "eta_seconds": 12.5,
  "message": "【第2页】生成语音：...",
  "timestamp": 1785570000.0,
  "error": null,
  "result_ready": false
}
```

客户端应持续读取直到收到 `status` 为 `COMPLETED` 或 `FAILED` 的终态事件后关闭。
任务不存在时，首事件为 `{"status":"FAILED","error":"not found"}` 后流结束。

**ProgressEvent 字段**：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `task_id` | string | 任务 ID |
| `status` | string | `PENDING`/`PROCESSING`/`COMPLETED`/`FAILED` |
| `stage` | string | 处理阶段（见下表） |
| `slide_idx` | int | 当前页码（1-based，非页级为 0） |
| `total_slides` | int | 总页数 |
| `percent` | float | 完成百分比 0.0~100.0 |
| `eta_seconds` | float\|null | 预计剩余秒数（早期为 null） |
| `message` | string | 进度说明 |
| `timestamp` | float | 事件时间戳 |
| `error` | string\|null | 错误信息（FAILED 时） |
| `result_ready` | bool | 结果是否可下载 |

**阶段枚举**：

| stage | 含义 |
| --- | --- |
| `VALIDATING` | 校验配置 |
| `READING_NOTES` | 读取备注 |
| `SYNTHESIZING` | TTS 合成 |
| `EMBEDDING` | 嵌入音频 |
| `SETTING_TRANSITION` | 设置自动翻页 |
| `SAVING` | 保存输出 |
| `COMPLETED` | 处理完成 |
| `FAILED` | 处理失败 |

**TaskSnapshot 扩展字段**（快照接口 `GET /api/v1/tasks/{id}` 与 `GET /api/v1/tasks?ids=` 的返回项，在 ProgressEvent 基础上补充；字段已归一化为 JSON 原生类型，非字符串）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `original_filename` | string | 上传的原始文件名（内部存储字段 `input_filename` 的对外命名） |
| `voice_name` | string | 创建时的语音名称 |
| `speech_rate` | string | 创建时的语速（如 `-10%`） |
| `auto_advance` | bool | 创建时是否启用自动翻页 |
| `auto_advance_delay` | number | 创建时的自动翻页延迟秒数 |
| `timestamp` | number | 快照更新时间戳（取自 `updated_at`） |

> SSE 增量事件（pub/sub 转发）为 ProgressEvent，**不一定**携带上述创建参数；首事件为当前快照（TaskSnapshot），携带完整字段。前端「重试」应从 `GET /api/v1/tasks/{id}` 快照读取创建参数预填。

---

## GET /api/v1/tasks/{task_id}

查询任务状态快照（归一化为 TaskSnapshot JSON，含创建参数）。

**成功** `200`：返回 TaskSnapshot（字段为数字/布尔等原生类型，含 `original_filename` 与创建参数）。
**错误** `404` `not_found`：任务不存在。

---

## GET /api/v1/tasks/{task_id}/result

下载处理结果 pptx。

| 状态码 | code | 说明 |
| --- | --- | --- |
| 200 | — | 返回 pptx 二进制（`application/vnd...presentationml.presentation`） |
| 409 | `not_ready` | 任务未完成（PENDING/PROCESSING） |
| 404 | `failed` | 任务 FAILED（含 `error`） |
| 404 | `not_found` | 任务不存在 |
| 410 | `expired` | 结果文件已过期被清理 |

---

## GET /api/v1/tasks

列出任务状态。`200`：`{"tasks": [ <TaskSnapshot>, ... ]}`。

| 查询参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `ids` | string | 否 | 逗号分隔的 task_id 列表；传入时只返回这些 id 的快照（不存在的 id 静默忽略），供前端列表页批量快照首屏渲染；不传则返回全部任务（无用户隔离，前端不使用，见 ADR-0002） |

---

## GET /api/v1/tasks/progress

多任务 SSE 实时进度流。`Content-Type: text/event-stream`。

一条连接推送 `ids` 指定的所有任务的进度事件，事件体同 `ProgressEvent`（带 `task_id` 区分），前端按 `task_id` 增量覆盖对应行——列表页无需为每个任务开独立连接或轮询。

| 查询参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `ids` | string | 是 | 逗号分隔的 task_id 列表 |

**行为**：
- 连接建立后，先为每个 id 推送一条当前快照事件（重连续看）；不存在的 id 推送一条 `{"status":"FAILED","error":"not found"}` 后不再订阅。
- 随后订阅各任务事件频道，转发实时 `ProgressEvent`；所有任务终态（`COMPLETED`/`FAILED`）后流结束。
- 空闲时推送心跳注释行 `: keepalive`（默认 15s）。
- 缺少或为空的 `ids` → `400` `{"code":"missing_ids"}`。

---

## GET /api/v1/health

健康检查。

- `200` `{"status":"ok","redis":true,"version":"0.1.0"}`
- `503` `{"status":"degraded","redis":false,"version":"0.1.0"}`

## GET /api/v1/voices

列出 Edge TTS 可用语音列表。

- `200` `{"voices": [ <语音对象>, ... ]}`
  - 每个语音对象除 Edge TTS 基础字段外，包含派生布尔字段 `Multilingual`，由 `refresh_voices()` 根据 `ShortName` 是否包含 `multilingual`（忽略大小写）生成。
  - 前端以该字段为准筛选多语言音色；旧数据缺字段时回退到 `ShortName` 命名匹配。
- `502` `{"tts_unavailable":"Edge TTS 服务不可用"}`
- `500` `{"voices_failed":"获取语音列表失败"}`

## POST /api/v1/voices/preview

使用指定语音与语速合成短文本，返回 Base64 音频与逐词时间戳（用于试听逐词高亮）；
不创建任务、不写 Redis、不进入任务历史。

**请求**：`multipart/form-data`

| 字段 | 类型 | 必填 | 默认 | 说明 |
| --- | --- | --- | --- | --- |
| `text` | string | 是 | — | 去除首尾空白后非空，最多 500 字符 |
| `voice_name` | string | 否 | `zh-CN-XiaoxiaoNeural` | Edge TTS 语音名称，校验规则同创建任务 |
| `speech_rate` | string | 否 | `+0%` | 语速，格式 `[+-]数字%` |

**成功响应** `200 application/json`（`Cache-Control: no-store`）：

```json
{
  "content_type": "audio/mpeg",
  "audio_base64": "SUQzBAAAAAAAI1RTU0UAAAA...",
  "duration_ms": 660,
  "boundary": "word",
  "words": [
    { "text": "生活", "offset_ms": 0, "duration_ms": 320 },
    { "text": "海洋", "offset_ms": 320, "duration_ms": 340 }
  ]
}
```

| 字段 | 说明 |
| --- | --- |
| `content_type` | 音频 MIME 类型，固定 `audio/mpeg` |
| `audio_base64` | MP3 的 Base64（不带 data URL 前缀） |
| `duration_ms` | 末词 `offset_ms + duration_ms`；无词边界时为 0，由前端按音频时长降级 |
| `boundary` | `word` 表示含词边界；`none` 表示服务未返回词边界 |
| `words[].text` | 词单元，中文为词/短语，英文为单词，可能不含标点 |
| `words[].offset_ms` | 词起始时间（相对音频起点，毫秒，已由 100ns ticks 换算） |
| `words[].duration_ms` | 词持续时间（毫秒） |

临时 MP3 在响应构造完成后即删除；客户端解码 Base64 后交给 `Audio` 播放。

**错误**：

| 状态码 | code | 触发条件 |
| --- | --- | --- |
| 400 | `empty_text` | 文本缺失、为空或仅含空白 |
| 422 | `text_too_long` | 文本超过 500 字符 |
| 422 | `invalid_config` | `voice_name` 或 `speech_rate` 非法 |
| 502 | `tts_unavailable` | Edge TTS 合成失败 |
| 500 | `preview_failed` | 临时文件写入或其他非预期错误 |