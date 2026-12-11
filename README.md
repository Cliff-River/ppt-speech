# ppt-speech ：开源免费的 PPT 配音平台

前后端分离的 PowerPoint 配音平台：

- 后端 `ppt-speech-python/`：FastAPI + Redis + SSE，负责将 PPT 备注合成语音、嵌入音频并输出结果文件
- 前端 `ppt-speech-nextjs/`：Next.js + HeroUI + Tailwind，负责语音选择、上传任务、实时进度与下载

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/home-hero-dark.png">
    <img src="docs/assets/home-hero-light.png" alt="首页 Hero：开源免费的 PPT 配音平台" width="100%">
  </picture>
</p>

## 快速开始（本地联调）

### 1) 启动后端

```bash
cd ppt-speech-python
uv run python -m ppt_speech.server
```

后端默认提供：

- `GET /api/v1/voices`：语音列表
- `POST /api/v1/tasks`：上传 PPTX 创建任务
- `GET /api/v1/tasks/{id}/progress`：SSE 进度
- `GET /api/v1/tasks/{id}/result`：下载结果

更多接口详见 [api.md](ppt-speech-python/docs/api.md)。

### 2) 启动前端

```bash
cd ../ppt-speech-nextjs
pnpm install
pnpm dev
```

前端通过 `NEXT_PUBLIC_API_BASE_URL`（默认 `http://127.0.0.1:8210`）**直连后端**（含 SSE），
不使用 Next rewrite 代理——避免 `text/event-stream` 被缓冲。后端已开启 CORS，默认允许
`http://localhost:3210` 与 `http://127.0.0.1:3210`。

> 推荐从仓库根执行 `make dev`：自动注入环境变量并同时启动 Redis 容器、后端与前端。

打开：

- http://localhost:3210/zh
- http://localhost:3210/en
- http://localhost:3210/fr
- http://localhost:3210/ja

## 文档

- 设计与规范：[docs/spec.md](docs/spec.md)
- 架构决策：[docs/adr/](docs/adr/README.md)
- 后端 API：[ppt-speech-python/docs/api.md](ppt-speech-python/docs/api.md)

## 许可证

本项目采用 MIT License，详见 [LICENSE](LICENSE)。

