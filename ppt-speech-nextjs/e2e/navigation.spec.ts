/**
 * 导航与列表行为 E2E：根路径首页、空态 CTA、语言切换、列表→详情、关于页。
 */
import { expect, test } from '@playwright/test'

const FIXTURE = 'e2e/fixtures/sample.pptx'

test('根路径渲染首页（不再重定向到任务列表）', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/(zh|en|fr|ja)\/$/)
  await expect(
    page.getByRole('link', { name: /快速开始|Get started|Commencer|はじめる/ }),
  ).toBeVisible()
})

test('首页「了解更多」进入关于页，且侧边栏无「关于」入口', async ({ page }) => {
  await page.goto('/zh/')
  await expect(page.getByRole('heading', { name: '开源免费的 PPT 配音平台' })).toBeVisible()

  await page.getByRole('link', { name: '了解更多' }).click()
  await expect(page).toHaveURL(/\/zh\/about$/)
  await expect(page.getByRole('heading', { name: '它解决什么问题' })).toBeVisible()

  const sidebar = page.getByRole('navigation', { name: '主导航' })
  await expect(sidebar.getByRole('link')).toHaveCount(3)
  await expect(sidebar.getByRole('link', { name: '关于' })).toHaveCount(0)
})

test('空态 CTA 跳转到新建任务页', async ({ page }) => {
  await page.goto('/zh/tasks')
  await page.evaluate(() => localStorage.removeItem('ppt_speech_my_task_ids'))
  await page.reload()

  await expect(page.getByText('还没有任务')).toBeVisible()
  await page.getByRole('button', { name: '创建任务' }).click()
  await expect(page).toHaveURL(/\/zh\/new$/)
})

test('切换语言到英文会变更路由前缀', async ({ page }) => {
  await page.goto('/zh/tasks')
  // 先确认导航栏已水合（不按 aria-label 过滤：各语言文案不同）。
  await expect(page.getByRole('navigation')).toBeVisible()

  // 触发器显示当前语言“简体中文”；点击打开 HeroUI Select 弹出层。
  await page.getByText('简体中文').first().click()
  await page.getByRole('option', { name: 'English' }).click()

  await expect(page).toHaveURL(/\/en\/tasks$/)
})

test('列表卡片点击进入任务详情', async ({ page }) => {
  // 通过 UI 创建一个任务：提交成功后 task_id 会被写入 localStorage 历史，
  // 无需等待后端处理完成，列表会立即以“排队中”状态展示该卡片。
  await page.goto('/zh/new')
  await page.setInputFiles('input[type="file"]', FIXTURE)

  const submit = page.getByRole('button', { name: '提交任务' })
  await expect(submit).toBeEnabled()
  await submit.click()

  await expect(page).toHaveURL(/\/zh\/tasks\/[^/]+$/)
  const taskId = page.url().split('/').pop()

  await page.goto('/zh/tasks')
  await expect(page.getByText('sample.pptx')).toBeVisible()
  await page.getByText('sample.pptx').first().click()
  await expect(page).toHaveURL(new RegExp(`/zh/tasks/${taskId}$`))
})
