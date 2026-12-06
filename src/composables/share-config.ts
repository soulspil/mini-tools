/*
 * Original for 随手口袋工具 (GPL-3.0). 分享卡片配置（不做诱导分享）。
 * 注意：onShareAppMessage/onShareTimeline 必须在各页面 .vue 里直接调用——
 * uni-app 编译器靠扫描页面源码中的钩子名来决定是否注册微信分享能力，
 * 放在本文件里调用不会生效。
 */

import { getTool } from '@/tools-registry'

const SHARE_IMAGE = '/static/share-cover.jpg'
const HOME_TITLE = '随手口袋工具｜图片压缩、二维码、WiFi 等免费小工具'

export function toolShareConfig(id: string) {
  const tool = getTool(id)
  const title = tool ? `${tool.name}｜随手口袋工具` : '随手口袋工具'
  return {
    message: () => ({
      title,
      path: tool ? `${tool.pagePath}?from=share` : '/pages/index/index?from=share',
      imageUrl: SHARE_IMAGE,
    }),
    timeline: () => ({
      title,
      query: 'from=timeline',
      imageUrl: SHARE_IMAGE,
    }),
  }
}

export function homeShareConfig() {
  return {
    message: () => ({
      title: HOME_TITLE,
      path: '/pages/index/index?from=share',
      imageUrl: SHARE_IMAGE,
    }),
    timeline: () => ({
      title: HOME_TITLE,
      query: 'from=timeline',
      imageUrl: SHARE_IMAGE,
    }),
  }
}
