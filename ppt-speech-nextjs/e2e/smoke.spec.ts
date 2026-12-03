/**
 * 首页冒烟测试。
 *
 * 只依赖页面自身渲染，不请求后端服务；语言通过显式路由固定，
 * 避免 next-intl 的 Accept-Language 检测导致重定向目标不确定。
 */
import { expect, test } from '@playwright/test'

test.describe('首页', () => {
  test('中文首页可访问并渲染标题与导航栏', async ({ page }) => {
    await page.goto('/zh')

    await expect(page).toHaveTitle('PPT配音平台')
    // 不按 aria-label 过滤：中英文导航栏的无障碍名称不同。
    await expect(page.getByRole('navigation')).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'PPT配音平台' }),
    ).toBeVisible()
  })

  test('英文路由渲染对应语言的标题', async ({ page }) => {
    await page.goto('/en')

    await expect(page).toHaveTitle('PPT Voiceover')
    await expect(page.getByRole('link', { name: 'PPT Voiceover' })).toBeVisible()
  })

  test('切换亮/暗主题会切换 html 的 dark 类', async ({ page }) => {
    await page.goto('/zh')

    const html = page.locator('html')
    const toggle = page.getByRole('button', { name: /切换到/ })
    await expect(toggle).toBeVisible()

    await toggle.click()
    await expect(html).toHaveClass(/dark/)

    await toggle.click()
    await expect(html).not.toHaveClass(/dark/)
  })
})
