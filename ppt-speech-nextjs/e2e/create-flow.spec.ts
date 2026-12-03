/**
 * 创建任务 E2E：表单校验（禁用态 / 非法文件）与真实闭环（上传→详情→完成→下载）。
 *
 * 闭环用例依赖真实后端 TTS，给足超时；本地必须有可用的 Redis 与 TTS 出口。
 */
import { expect, test } from '@playwright/test'

const FIXTURE = 'e2e/fixtures/sample.pptx'

test('未选文件时提交按钮禁用，选择合法文件后启用', async ({ page }) => {
  await page.goto('/zh/new')

  const submit = page.getByRole('button', { name: '提交任务' })
  await expect(submit).toBeDisabled()

  await page.setInputFiles('input[type="file"]', FIXTURE)
  await expect(submit).toBeEnabled()
})

test('上传非 pptx 文件显示校验错误', async ({ page }) => {
  await page.goto('/zh/new')

  await page.setInputFiles('input[type="file"]', {
    name: 'bad.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('not a pptx'),
  })

  // Next 自身也有一个 role=alert 的路由播报节点，故按文案定位避免 strict mode 多匹配。
  await expect(page.getByText(/仅支持 .pptx/)).toBeVisible()
})

test('完整闭环：上传 → 跳转详情 → 处理完成 → 下载结果', async ({ page }) => {
  test.setTimeout(180_000)

  await page.goto('/zh/new')
  await page.setInputFiles('input[type="file"]', FIXTURE)

  const submit = page.getByRole('button', { name: '提交任务' })
  await expect(submit).toBeEnabled()
  await submit.click()

  // 提交成功后跳转到详情页
  await expect(page).toHaveURL(/\/zh\/tasks\/[^/]+$/)

  // 等待后端处理完成：仅当 result_ready 时才渲染“下载结果”按钮，作为完成信号。
  await expect(page.getByRole('button', { name: '下载结果' })).toBeVisible({
    timeout: 150_000,
  })
  await expect(page.getByText(/配音完成/)).toBeVisible()

  // 下载嵌入音频后的 PPTX
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: '下载结果' }).click()
  const download = await downloadPromise

  const savedPath = await download.path()
  expect(savedPath).toBeTruthy()
})
