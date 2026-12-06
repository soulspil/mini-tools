<script setup lang="ts">
import { LINKS } from '@/config/links'
import { useCopy } from '@/composables/use-copy'

const { copy } = useCopy()

function openLicenses() {
  uni.navigateTo({ url: '/pages/licenses/licenses' })
}
</script>

<template>
  <view class="page">
    <view class="card hero">
      <image class="logo" src="/static/logo.png" mode="aspectFit" />
      <view class="name">随手口袋工具</view>
      <view class="muted">版本 0.1.0</view>
      <view class="slogan">本地计算 · 无需登录 · 免费即用</view>
    </view>

    <view class="card">
      <view class="card-title">隐私承诺</view>
      <view class="body">
        绝大多数计算在你的手机本地完成，不收集个人信息。
        仅在您主动操作时使用：剪贴板（复制结果）、相册写入（保存二维码/压缩图/转换图）、读取所选图片（图片压缩/格式转换）、从聊天选择文件（文档格式转换）。
        所选图片会先送微信官方内容安全接口检测，检测后临时文件立即删除、不存储。
        文档格式转换会将所选文件短暂上传至微信云开发环境完成互转，转换结束后删除临时文件，不长期存储。
        另通过微信官方统计上报匿名功能使用次数以改进产品，不含个人信息与输入内容。
      </view>
    </view>

    <view class="card">
      <view class="card-title">开源声明</view>
      <view class="body">
        本小程序基于开源项目 it-tools（Copyright Corentin Thomasset）移植，整体以 GPL-3.0 许可证开源。
        您可以自由使用、修改与分发本程序源码，但需保留相同许可证与署名。
      </view>
      <view class="link-row">
        <view class="link-text">{{ LINKS.upstreamRepo }}</view>
        <button class="btn btn-plain btn-small" @click="copy(LINKS.upstreamRepo)">
          复制
        </button>
      </view>
      <view v-if="LINKS.sourceRepo" class="link-row">
        <view class="link-text">{{ LINKS.sourceRepo }}</view>
        <button class="btn btn-plain btn-small" @click="copy(LINKS.sourceRepo)">
          复制
        </button>
      </view>
      <view v-else class="muted">本小程序源码仓库：发布前公开（GPL-3.0）。</view>
      <view class="row licenses-row">
        <button class="btn btn-plain" @click="openLicenses">
          查看开源许可
        </button>
      </view>
    </view>

    <view class="card">
      <view class="card-title">致谢</view>
      <view class="body">
        感谢 it-tools 作者 Corentin Thomasset 与贡献者，以及 qrcode、date-fns、pinia、Vue、uni-app 等开源项目。
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
  padding: 48rpx 28rpx;
}

.logo {
  width: 128rpx;
  height: 128rpx;
  border-radius: 28rpx;
  margin-bottom: 12rpx;
}

.name {
  font-size: 36rpx;
  font-weight: 700;
}

.slogan {
  margin-top: 12rpx;
  color: var(--brand);
  font-size: 24rpx;
}

.body {
  font-size: 26rpx;
  color: var(--text-2);
  line-height: 1.8;
}

.link-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-top: 20rpx;
}

.link-text {
  flex: 1;
  font-size: 24rpx;
  color: var(--text-3);
  word-break: break-all;
}

.licenses-row {
  margin-top: 24rpx;
}
</style>