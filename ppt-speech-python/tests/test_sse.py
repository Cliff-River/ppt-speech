"""SSE 事件流测试。

使用 fakeredis（共享 FakeServer）验证 :func:`event_stream`：
- 任务不存在 → 首事件为 FAILED 且流结束。
- 任务已终态（COMPLETED）→ 首事件即终态并结束。
- 处理中任务 → 首事件为快照，后续转发 pub/sub 消息，遇终态结束。
"""

import asyncio
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "src"))

import fakeredis
from fakeredis import FakeServer

from ppt_speech.server import redis_client
from ppt_speech.server.progress import TaskStatus, serialize_task_snapshot
from ppt_speech.server.sse import event_stream, multi_event_stream


def _make_redis(server: FakeServer):
    return fakeredis.FakeAsyncRedis(server=server, decode_responses=True)


def _data_payload(chunk: str) -> dict | None:
    """从 SSE chunk 解析 data 负载；心跳行返回 None。"""
    for line in chunk.splitlines():
        if line.startswith("data: "):
            return json.loads(line[len("data: "):])
    return None


async def _collect(stream, max_chunks: int = 20) -> list[str]:
    chunks: list[str] = []
    async for chunk in stream:
        chunks.append(chunk)
        if len(chunks) >= max_chunks:
            break
    return chunks


class TestEventStream(unittest.IsolatedAsyncioTestCase):
    """event_stream 行为测试。"""

    async def test_not_found_yields_failed(self) -> None:
        """任务不存在 → 首事件 FAILED 并结束。"""
        server = FakeServer()
        redis = _make_redis(server)

        chunks = await _collect(event_stream("no-such-task", redis, heartbeat_seconds=1))
        self.assertEqual(len(chunks), 1)
        event = _data_payload(chunks[0])
        self.assertEqual(event["status"], TaskStatus.FAILED)
        self.assertEqual(event["error"], "not found")

    async def test_terminal_yields_first_and_ends(self) -> None:
        """任务已 COMPLETED → 首事件即终态并结束。"""
        server = FakeServer()
        redis = _make_redis(server)
        task_id = "t-done"
        await redis.hset(
            redis_client.task_key(task_id),
            mapping={
                "status": TaskStatus.COMPLETED,
                "stage": "COMPLETED",
                "percent": "100.0",
                "result_ready": "true",
                "message": "完成",
            },
        )

        chunks = await _collect(event_stream(task_id, redis, heartbeat_seconds=1))
        self.assertEqual(len(chunks), 1)
        event = _data_payload(chunks[0])
        self.assertEqual(event["status"], TaskStatus.COMPLETED)
        self.assertTrue(event["result_ready"])

    async def test_midstream_forwards_pubsub_until_terminal(self) -> None:
        """处理中任务：首事件为快照，转发 pub/sub 消息，遇 COMPLETED 结束。"""
        server = FakeServer()
        redis = _make_redis(server)
        task_id = "t-mid"
        channel = redis_client.events_channel(task_id)
        await redis.hset(
            redis_client.task_key(task_id),
            mapping={
                "status": TaskStatus.PROCESSING,
                "stage": "SYNTHESIZING",
                "slide_idx": "1",
                "total_slides": "2",
                "percent": "25.0",
            },
        )

        async def publish_later() -> None:
            # 等待 event_stream 完成订阅
            await asyncio.sleep(0.2)
            await redis.publish(
                channel,
                json.dumps({"status": "PROCESSING", "stage": "EMBEDDING", "percent": 75.0}),
            )
            await asyncio.sleep(0.1)
            await redis.publish(
                channel,
                json.dumps(
                    {
                        "status": TaskStatus.COMPLETED,
                        "stage": "COMPLETED",
                        "percent": 100.0,
                        "result_ready": True,
                    }
                ),
            )

        task = asyncio.create_task(publish_later())
        chunks = await _collect(event_stream(task_id, redis, heartbeat_seconds=2))
        await task

        # 至少：首快照 + EMBEDDING + COMPLETED
        events = [e for e in (_data_payload(c) for c in chunks) if e]
        statuses = [e.get("status") for e in events]
        self.assertEqual(statuses[0], TaskStatus.PROCESSING)
        self.assertIn(TaskStatus.COMPLETED, statuses)
        self.assertEqual(statuses[-1], TaskStatus.COMPLETED)


class TestSerializeTaskSnapshot(unittest.TestCase):
    """serialize_task_snapshot 类型归一化与字段映射测试。"""

    def test_normalizes_types_and_maps_original_filename(self) -> None:
        data = {
            "task_id": "t",
            "status": "PROCESSING",
            "stage": "SYNTHESIZING",
            "slide_idx": "2",
            "total_slides": "5",
            "percent": "30.5",
            "eta_seconds": "12.0",
            "message": "msg",
            "updated_at": "1700000000.0",
            "error": "",
            "result_ready": "false",
            "input_filename": "deck.pptx",
            "voice_name": "en-US-JennyNeural",
            "speech_rate": "-10%",
            "auto_advance": "false",
            "auto_advance_delay": "3.5",
        }
        snap = serialize_task_snapshot("t", data)
        self.assertEqual(snap["task_id"], "t")
        self.assertEqual(snap["status"], "PROCESSING")
        self.assertEqual(snap["slide_idx"], 2)  # int
        self.assertEqual(snap["total_slides"], 5)
        self.assertEqual(snap["percent"], 30.5)  # float
        self.assertEqual(snap["eta_seconds"], 12.0)
        self.assertEqual(snap["timestamp"], 1700000000.0)
        self.assertIsNone(snap["error"])
        self.assertFalse(snap["result_ready"])
        self.assertEqual(snap["original_filename"], "deck.pptx")  # input_filename → original_filename
        self.assertEqual(snap["voice_name"], "en-US-JennyNeural")
        self.assertEqual(snap["speech_rate"], "-10%")
        self.assertIs(snap["auto_advance"], False)  # bool
        self.assertEqual(snap["auto_advance_delay"], 3.5)

    def test_defaults_and_invalid_values(self) -> None:
        snap = serialize_task_snapshot("", {})
        self.assertEqual(snap["task_id"], "")
        self.assertEqual(snap["status"], "")
        self.assertEqual(snap["slide_idx"], 0)
        self.assertEqual(snap["percent"], 0.0)
        self.assertIsNone(snap["eta_seconds"])
        self.assertEqual(snap["timestamp"], 0.0)
        self.assertEqual(snap["speech_rate"], "+0%")  # 默认
        self.assertTrue(snap["auto_advance"])  # 默认 true
        self.assertEqual(snap["auto_advance_delay"], 2.0)
        self.assertEqual(snap["original_filename"], "")

        # 非法数字字符串回退到默认
        snap2 = serialize_task_snapshot(
            "t",
            {
                "percent": "abc",
                "slide_idx": "x",
                "auto_advance_delay": "nope",
            },
        )
        self.assertEqual(snap2["percent"], 0.0)
        self.assertEqual(snap2["slide_idx"], 0)
        self.assertEqual(snap2["auto_advance_delay"], 2.0)

        # 布尔真值别名
        for truthy in ("true", "1", "yes", "on", "True"):
            self.assertTrue(
                serialize_task_snapshot("t", {"auto_advance": truthy})[
                    "auto_advance"
                ]
            )
        self.assertFalse(
            serialize_task_snapshot("t", {"auto_advance": "false"})["auto_advance"]
        )


class TestMultiEventStream(unittest.IsolatedAsyncioTestCase):
    """multi_event_stream 行为测试。"""

    async def test_empty_ids_ends_immediately(self) -> None:
        server = FakeServer()
        redis = _make_redis(server)
        chunks = await _collect(multi_event_stream([], redis, heartbeat_seconds=1))
        self.assertEqual(chunks, [])

    async def test_missing_ids_yield_failed_then_end(self) -> None:
        server = FakeServer()
        redis = _make_redis(server)
        chunks = await _collect(
            multi_event_stream(["nope-1", "nope-2"], redis, heartbeat_seconds=1)
        )
        events = [e for e in (_data_payload(c) for c in chunks) if e]
        self.assertEqual({e["task_id"] for e in events}, {"nope-1", "nope-2"})
        self.assertTrue(all(e["status"] == TaskStatus.FAILED for e in events))

    async def test_mixed_snapshots_and_pubsub_until_all_terminal(self) -> None:
        """运行中 + 已完成 + 缺失：首快照齐全，pubsub 按 task_id 路由，全部终态后结束。"""
        server = FakeServer()
        redis = _make_redis(server)
        await redis.hset(
            redis_client.task_key("t-running"),
            mapping={
                "task_id": "t-running",
                "status": TaskStatus.PROCESSING,
                "stage": "SYNTHESIZING",
                "percent": "10.0",
            },
        )
        await redis.hset(
            redis_client.task_key("t-done"),
            mapping={
                "task_id": "t-done",
                "status": TaskStatus.COMPLETED,
                "percent": "100.0",
                "result_ready": "true",
            },
        )
        ch = redis_client.events_channel("t-running")

        async def publish_later() -> None:
            await asyncio.sleep(0.2)
            await redis.publish(
                ch,
                json.dumps(
                    {
                        "task_id": "t-running",
                        "status": TaskStatus.PROCESSING,
                        "stage": "EMBEDDING",
                        "percent": 80.0,
                    }
                ),
            )
            await asyncio.sleep(0.1)
            await redis.publish(
                ch,
                json.dumps(
                    {
                        "task_id": "t-running",
                        "status": TaskStatus.COMPLETED,
                        "stage": "COMPLETED",
                        "percent": 100.0,
                        "result_ready": True,
                    }
                ),
            )

        task = asyncio.create_task(publish_later())
        chunks = await _collect(
            multi_event_stream(
                ["t-running", "t-done", "missing"], redis, heartbeat_seconds=2
            )
        )
        await task

        events = [e for e in (_data_payload(c) for c in chunks) if e]
        statuses = [e.get("status") for e in events]
        # 首快照：t-running PROCESSING、t-done COMPLETED、missing FAILED
        self.assertIn(TaskStatus.PROCESSING, statuses)
        self.assertIn(TaskStatus.COMPLETED, statuses)
        self.assertIn(TaskStatus.FAILED, statuses)
        # 按 task_id 路由：收到 EMBEDDING 增量事件
        self.assertTrue(any(e.get("stage") == "EMBEDDING" for e in events))
        # 全部终态后流结束，末尾为 t-running 的 COMPLETED
        self.assertEqual(statuses[-1], TaskStatus.COMPLETED)

    async def test_emits_keepalive_when_idle(self) -> None:
        server = FakeServer()
        redis = _make_redis(server)
        await redis.hset(
            redis_client.task_key("t-idle"),
            mapping={"task_id": "t-idle", "status": TaskStatus.PROCESSING},
        )
        chunks = await _collect(
            multi_event_stream(["t-idle"], redis, heartbeat_seconds=0.05),
            max_chunks=4,
        )
        # 首事件之后应出现心跳注释行
        self.assertTrue(any(c == ": keepalive\n\n" for c in chunks[1:]))


if __name__ == "__main__":
    unittest.main()
