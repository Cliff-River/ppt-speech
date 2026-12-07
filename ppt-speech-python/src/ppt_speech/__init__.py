"""ppt_speech — 将 PowerPoint 备注自动转为语音并嵌入演示文稿的工具包。

功能概述
========
本包读取 ``.pptx`` 文件中每张幻灯片的备注文字，调用 Microsoft Edge 在线
文本转语音（TTS）服务生成 MP3 音频，再将音频嵌入对应幻灯片并修改底层
OOXML 时序，使其在幻灯片进入时自动播放。同时根据每页音频的精确时长，
按「音频时长 + n 秒」设置自动切换时间，实现音频播放完成后自动翻页。
最终输出一份「自带旁白、自动推进」的演示文稿，适合录制网课、自动讲解、
无障碍演示等场景。

子包结构
========
- :mod:`ppt_speech.core` — 核心处理逻辑（配置、流水线、TTS、音频、翻页）。
- :mod:`ppt_speech.core.audio` — 音频处理子包（时长解析与嵌入）。
- :mod:`ppt_speech.server` — 服务端子包（FastAPI HTTP 服务、SSE、Redis）。
- :mod:`ppt_speech.cli` — 命令行界面子包。

依赖关系
========
- ``core`` 子包不依赖 ``server`` 和 ``cli``。
- ``server`` 和 ``cli`` 子包可依赖 ``core`` 提供的公共功能。
- 本文件同时向后兼容：从旧路径（``ppt_speech.config``、``ppt_speech.audio``
  等）导入仍然可用。

快速使用
========
作为库调用：

>>> import asyncio
>>> from pathlib import Path
>>> from ppt_speech import PTSpeechConfig, speak_ppt_notes
>>> config = PTSpeechConfig(
...     input_dir=Path("data"),
...     output_dir=Path("data"),
...     voice_name="zh-CN-XiaoxiaoNeural",
...     speech_rate="+0%",
... )
>>> asyncio.run(speak_ppt_notes(config))  # doctest: +SKIP

命令行：

- ``uv run ppt-speech create``：读取 PPT 备注，TTS 配音并嵌入音频，输出新 PPT
  （等价于 ``uv run python -m ppt_speech create``；省略子命令时默认按 create
  处理，向后兼容旧版平铺式参数）。
- ``uv run ppt-speech voice``：检索可用音色列表，支持关键词搜索与多条件过滤。
- ``uv run ppt-speech voice --refresh``：联网刷新音色缓存 ``voices.json``。

注意事项
========
- **自动翻页原理**：PowerPoint 原生无「音频结束即翻页」触发器；本包采用
  「读取音频时长 + 缓冲秒数」方案写入 OOXML ``<p:transition>`` 的 ``advTm``
  （毫秒），兼容 PowerPoint 2016/2019/365 与 WPS 演示。可通过
  ``PTSpeechConfig.auto_advance`` 关闭。
- **临时文件**：中间音频默认存于系统临时目录（``tempfile``），处理结束
  （无论成功与否）自动清理；亦可通过 ``PTSpeechConfig.temp_audio_dir`` 指定。
- **优雅降级**：某页音频缺失或时长解析失败时仅跳过该页自动翻页（打印
  ``⚠️`` 警告），不影响整体配音与保存流程。
"""

from ppt_speech.core.audio import (
    embed_audio_autoplay,
    get_audio_duration,
    remove_embedded_audio,
)
from ppt_speech.core.config import PptSpeechConfig
from ppt_speech.core.notes_reader import read_notes_text
from ppt_speech.core.pipeline import process_slides, speak_ppt_notes
from ppt_speech.core.slide_transition import (
    clear_advance_after_time,
    set_advance_after_time,
)
from ppt_speech.core.tts_client import (
    get_voices_list,
    normalize_voice_name,
    text_to_mp3,
    text_to_mp3_with_words,
)

__all__ = [
    "PptSpeechConfig",
    "embed_audio_autoplay",
    "remove_embedded_audio",
    "get_audio_duration",
    "get_voices_list",
    "main",
    "normalize_voice_name",
    "process_slides",
    "read_notes_text",
    "set_advance_after_time",
    "clear_advance_after_time",
    "speak_ppt_notes",
    "text_to_mp3",
    "text_to_mp3_with_words",
]


def main() -> None:
    """控制台入口（历史重导出，直接转发到 :func:`ppt_speech.cli.main.main`）。

    当前控制台脚本声明为 ``ppt-speech = "ppt_speech.cli:main"``，本函数
    仅供旧引用兼容；亦可经由 ``python -m ppt_speech``
    （见 :mod:`ppt_speech.__main__`）触发。

    不带参数时打印顶层帮助；``create`` 子命令缺少必填的 ``-i``/``-o``
    时打印该子命令帮助，不再以任何默认路径自动执行配音流程。如需以库
    方式自定义路径、语音或语速，请使用 :func:`speak_ppt_notes` 显式传入
    :class:`PTSpeechConfig` 配置对象。
    """

    from ppt_speech.cli.main import main as cli_main

    cli_main()