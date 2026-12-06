import { describe, expect, it, vi } from 'vitest'

vi.mock('@/tools-registry', () => ({
  getTool: (id: string) =>
    id === 'qr-code'
      ? { name: '二维码生成器', pagePath: '/pages-tools/qr-code/index' }
      : undefined,
}))

import { homeShareConfig, toolShareConfig } from '@/composables/share-config'

describe('share-config', () => {
  it('builds 转发 and 朋友圈 payloads for a tool page', () => {
    const config = toolShareConfig('qr-code')
    expect(config.message()).toEqual({
      title: '二维码生成器｜随手口袋工具',
      path: '/pages-tools/qr-code/index?from=share',
      imageUrl: '/static/share-cover.jpg',
    })
    expect(config.timeline()).toEqual({
      title: '二维码生成器｜随手口袋工具',
      query: 'from=timeline',
      imageUrl: '/static/share-cover.jpg',
    })
  })

  it('falls back to the home page for an unknown tool', () => {
    const config = toolShareConfig('nope')
    expect(config.message().path).toBe('/pages/index/index?from=share')
    expect(config.message().title).toBe('随手口袋工具')
  })

  it('builds 转发 and 朋友圈 payloads for the home page', () => {
    const config = homeShareConfig()
    expect(config.message().path).toBe('/pages/index/index?from=share')
    expect(config.message().title).toContain('随手口袋工具')
    expect(config.timeline().query).toBe('from=timeline')
  })
})
