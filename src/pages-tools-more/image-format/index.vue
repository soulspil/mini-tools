<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { onLoad, onShareAppMessage, onShareTimeline } from '@dcloudio/uni-app'
import { formatBytes } from '@/core/image/compress'
import type { ImageFormat } from '@/core/image/format'
import { chooseImage, convertImageFormat, saveWithRetry, type ChosenImage, type ConvertedImage } from '@/adapters/image'
import { checkImageSafe } from '@/adapters/sec-check'
import { useHistoryStore } from '@/stores/history'
import { useDebounceFn } from '@/composables/use-debounce'
import { toolShareConfig } from '@/composables/share-config'

const TOOL_ID = 'image-format'
const share = toolShareConfig(TOOL_ID)
onShareAppMessage(share.message)
onShareTimeline(share.timeline)
const history = useHistoryStore()

const FORMAT_OPTIONS: ImageFormat[] = ['jpg', 'png']
const formatLabels = ['JPG', 'PNG']

const original = ref<ChosenImage | null>(null)
const converted = ref<ConvertedImage | null>(null)
const formatIndex = ref(0)
const quality = ref(90)
const busy = ref(false)

const targetFormat = computed(() => FORMAT_OPTIONS[formatIndex.value])
const showQuality = computed(() => targetFormat.value === 'jpg')

async function runConvert() {
  if (!original.value) return
  busy.value = true
  try {
    converted.value = await convertImageFormat(original.value.path, {
      format: targetFormat.value,
      quality: quality.value / 100,
      width: original.value.width,
      height: original.value.height,
    })
  }
  catch {
    uni.showToast({ title: '转换失败，请重试', icon: 'none' })
  }
  finally {
    busy.value = false
  }
}
const debouncedConvert = useDebounceFn(runConvert, 300)

async function pick() {
  try {
    original.value = await chooseImage()
    converted.value = null
    const safe = await checkImageSafe(original.value.path)
    if (!safe) {
      original.value = null
      uni.showToast({ title: '图片含违规信息，无法处理', icon: 'none' })
      return
    }
    await runConvert()
  }
  catch (e: any) {
    if (!/cancel/i.test(e?.errMsg || '')) {
      uni.showToast({ title: '选择图片失败，请确认已授权隐私指引', icon: 'none' })
    }
  }
}

function save() {
  if (converted.value) saveWithRetry(converted.value.path)
}

watch([formatIndex, quality], debouncedConvert)

onLoad(() => {
  history.record(TOOL_ID)
})
</script>

<template>
  <tool-page>
    <view class="card">
      <view class="row-between">
        <view class="card-title no-margin">原图</view>
        <button class="btn btn-plain btn-small" @click="pick">{{ original ? '重新选择' : '选择图片' }}</button>
      </view>
      <template v-if="original">
        <image class="preview" :src="original.path" mode="aspectFit" />
        <view class="meta">
          <text>{{ original.width }}×{{ original.height }}</text>
          <text class="size">{{ formatBytes(original.size) }}</text>
        </view>
      </template>
      <view v-else class="empty">选择一张图片，本地转 JPG / PNG。</view>
    </view>

    <view v-if="original" class="card">
      <view class="card-title">输出格式</view>
      <picker mode="selector" :range="formatLabels" :value="formatIndex" @change="formatIndex = Number($event.detail.value)">
        <view class="picker-box">{{ formatLabels[formatIndex] }} ▾</view>
      </picker>
      <view v-if="showQuality" class="slider-row gap">
        <text class="ch">质量</text>
        <slider :value="quality" :min="10" :max="100" :step="5" :block-size="20" activeColor="#84cc16"
          @change="quality = Number(($event as any).detail.value)" />
        <text class="val">{{ quality }}%</text>
      </view>
      <view v-else class="muted gap">PNG 为无损导出，无需质量设置。</view>
    </view>

    <view v-if="original" class="card">
      <view class="row-between">
        <view class="card-title no-margin">转换结果</view>
        <view v-if="converted" class="badge">{{ converted.format.toUpperCase() }}</view>
      </view>
      <view v-if="busy" class="empty">转换中…</view>
      <template v-else-if="converted">
        <image class="preview" :src="converted.path" mode="aspectFit" />
        <view class="meta">
          <text>{{ converted.width }}×{{ converted.height }}</text>
          <text class="size good">{{ formatBytes(converted.size) }}</text>
        </view>
        <button class="btn gap" @click="save">保存到相册</button>
      </template>
      <view v-else class="empty">调整设置后自动转换。</view>
    </view>
  </tool-page>
</template>

<style lang="scss" scoped>
.no-margin { margin-bottom: 0; }
.gap { margin-top: 20rpx; }
.preview {
  width: 100%;
  height: 320rpx;
  margin-top: 20rpx;
  border-radius: 16rpx;
  background-color: var(--bg);
}
.meta {
  display: flex;
  justify-content: space-between;
  margin-top: 12rpx;
  font-size: 26rpx;
  color: var(--text-2);
  .size { font-weight: 700; color: var(--text); }
  .good { color: #65a30d; }
}
.empty {
  padding: 60rpx 0;
  text-align: center;
  color: var(--text-3);
  font-size: 26rpx;
}
.badge {
  background-color: rgba(132, 204, 22, 0.15);
  color: #65a30d;
  font-weight: 700;
  font-size: 26rpx;
  border-radius: 10rpx;
  padding: 6rpx 16rpx;
}
.slider-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  slider { flex: 1; }
  .ch { flex: 0 0 70rpx; font-size: 26rpx; color: var(--text-2); font-weight: 600; }
  .val { flex: 0 0 90rpx; text-align: right; font-size: 26rpx; }
}
.picker-box {
  background-color: var(--bg);
  border: 1rpx solid var(--border);
  border-radius: 12rpx;
  height: 84rpx;
  line-height: 84rpx;
  padding: 0 20rpx;
  font-size: 26rpx;
}
</style>
