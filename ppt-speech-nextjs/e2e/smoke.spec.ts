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

    await expect(page).toHaveTitle('PPT 自动配音')
    await expect(
      page.getByRole('navigation', { name: 'Main navigation' }),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'PPT 自动配音' }),
    ).toBeVisible()
  })

  test('英文路由渲染对应语言的标题', async ({ page }) => {
    await page.goto('/en')

    await expect(page).toHaveTitle('PPT Voiceover')
    await expect(page.getByRole('link', { name: 'PPT Voiceover' })).toBeVisible()
  })
})
