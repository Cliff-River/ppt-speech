import { defineConfig, devices } from '@playwright/test'

const PORT = Number(process.env.PORT ?? 3000)
const baseURL = `http://localhost:${PORT}`

const BACKEND_PORT = Number(process.env.BACKEND_PORT ?? 8000)
const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? `http://127.0.0.1:${BACKEND_PORT}`
const BACKEND_URL = new URL(API_BASE_URL).origin

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // 前端 dev 为单进程，并发过高会导致首屏编译/水合超时；串行更稳定。
  workers: 1,
  reporter: process.env.CI
    ? [['github'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  // dev 首屏按需编译较慢，放宽全局断言超时（仅对未显式指定 timeout 的断言生效）。
  expect: { timeout: 15_000 },
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  // 同时拉起前端与真实后端：前端直连后端（浏览器侧 NEXT_PUBLIC_API_BASE_URL），
  // 不走 Next rewrite 代理，SSE 才不会被缓冲（见 ADR-0003）。
  webServer: [
    {
      command: process.env.CI ? 'pnpm build && pnpm start' : 'pnpm dev',
      url: baseURL,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: { PORT: String(PORT), NEXT_PUBLIC_API_BASE_URL: API_BASE_URL },
    },
    {
      command: `uv --directory ../ppt-speech-python run ppt-speech-server`,
      url: `${BACKEND_URL}/api/v1/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        PORT: String(BACKEND_PORT),
        REDIS_HOST: process.env.REDIS_HOST ?? 'localhost',
        REDIS_PORT: process.env.REDIS_PORT ?? '6379',
      },
    },
  ],
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
