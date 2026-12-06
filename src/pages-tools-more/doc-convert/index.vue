<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad, onShareAppMessage, onShareTimeline, onUnload } from '@dcloudio/uni-app'
import { formatBytes } from '@/core/image/compress'
import { DOC_FORMAT_LABELS, type DocFormat } from '@/core/doc/format'
import {
  cleanup,
  convertDocument,
  openDocument,
  pickDocument,
  readTextFile,
  targetFormats,
  type ConvertedDoc,
  type PickedDoc,
} from '@/adapters/doc-convert'
import { useCopy } from '@/composables/use-copy'
import { toolShareConfig } from '@/composables/share-config'
import { useHistoryStore } from '@/stores/history'

const TOOL_ID = 'doc-convert'
const share = toolShareConfig(TOOL_ID)
onShareAppMessage(share.message)
onShareTimeline(share.timeline)
const history = useHistoryStore()
const { copy } = useCopy()

const picked = ref<PickedDoc | null>(null)
const result = ref<ConvertedDoc | null>(null)
const previewText = ref('')
const targetIndex = ref(0)
const busy = ref(false)
const resultFileIDs = ref<string[]>([])

const targets = computed(() => (picked.value ? targetFormats(picked.value.format) : []))
const targetLabels = computed(() => targets.value.map(f => DOC_FORMAT_LABELS[f]))
const targetFormat = computed(() => targets.value[targetIndex.value] || null)
const isTextResult = computed(() => result.value && (result.value.format === 'md' || result.value.format === 'html'))
const pdfNote = 'PDF≤2MB、文本层提取（扫描件无效）；Word 为纯文本重排，非原版式。'

async function pick() {
  try {
    await cleanup(resultFileIDs.value)
    resultFileIDs.value = []
    picked.value = await pickDocument()
    result.value = null
    previewText.value = ''
    targetIndex.value = 0
  }
  catch (e: any) {
    const msg = String(e?.errMsg || e?.message || '')
    if (/cancel|取消/i.test(msg)) return
    if (/pdf too large/i.test(msg)) {
      uni.showToast({ title: 'PDF 不能超过 2MB', icon: 'none' })
      return
    }
    if (/too large/i.test(msg)) {
      uni.showToast({ title: '文件不能超过 10MB', icon: 'none' })
      return
    }
    if (/unsupported/i.test(msg)) {
      uni.showToast({ title: '仅支持 MD / HTML / DOCX / PDF', icon: 'none' })
      return
    }
    if (/only mp-weixin|cloud unavailable/i.test(msg)) {
      uni.showToast({ title: '请在微信小程序中使用', icon: 'none' })
      return
    }
    // 真机常见：后台未声明「选中的文件」隐私，或用户未同意隐私指引
    if (/privacy|隐私|agreement|scope|112|auth/i.test(msg)) {
      uni.showToast({ title: '请先同意隐私指引，并确认后台已声明「选中的文件」', icon: 'none', duration: 3000 })
      return
    }
    uni.showToast({ title: msg ? `选择失败：${msg.slice(0, 36)}` : '选择文件失败', icon: 'none', duration: 3000 })
  }
}

async function runConvert() {
  if (!picked.value || !targetFormat.value) return
  busy.value = true
  try {
    await cleanup(resultFileIDs.value)
    resultFileIDs.value = []
    const converted = await convertDocument(picked.value, targetFormat.value)
    result.value = converted
    resultFileIDs.value = [converted.fileID]
    if (converted.format === 'md' || converted.format === 'html') {
      previewText.value = await readTextFile(converted.localPath)
    }
    else {
      previewText.value = ''
    }
  }
  catch (e: any) {
    const msg = String(e?.message || e?.errMsg || '')
    console.error('[doc-convert]', msg, e)
    if (/security|blocked/i.test(msg)) {
      uni.showToast({ title: '内容未通过安全检测', icon: 'none' })
    }
    else if (/cloud unavailable|only mp-weixin/i.test(msg)) {
      uni.showToast({ title: '请在微信小程序中使用', icon: 'none' })
    }
    else if (/FUNCTION_NOT_FOUND|not found|不存在/i.test(msg)) {
      uni.showToast({ title: '云函数未部署', icon: 'none' })
    }
    else if (/-504003|TIME_LIMIT|timed out|timeout/i.test(msg)) {
      uni.showToast({ title: '转换超时，请把云函数超时调到60秒', icon: 'none', duration: 3000 })
    }
    else if (/-505004|MEMORY_LIMIT|memory exceeded/i.test(msg)) {
      uni.showToast({ title: '内存不足，请换更小的PDF（≤2MB）', icon: 'none', duration: 3000 })
    }
    else if (/PDF too large|pdf too large/i.test(msg)) {
      uni.showToast({ title: 'PDF不能超过2MB', icon: 'none' })
    }
    else if (/pdf|parse|XRef|InvalidPDF/i.test(msg)) {
      uni.showToast({ title: 'PDF解析失败', icon: 'none' })
    }
    else if (/too large/i.test(msg)) {
      uni.showToast({ title: '文件过大（上限10MB）', icon: 'none' })
    }
    else {
      const short = msg.replace(/^Error:\s*/i, '').slice(0, 36)
      uni.showToast({ title: short || '转换失败，请重试', icon: 'none' })
    }
  }
  finally {
    busy.value = false
  }
}

async function openResult() {
  if (!result.value) return
  try {
    await openDocument(result.value.localPath, result.value.format)
  }
  catch {
    uni.showToast({ title: '无法打开文件', icon: 'none' })
  }
}

function copyResult() {
  if (!previewText.value) return
  copy(previewText.value)
}

onLoad(() => {
  history.record(TOOL_ID)
})

onUnload(() => {
  cleanup(resultFileIDs.value)
})
</script>

<template>
  <tool-page>
    <view class="card">
      <view class="card-title">使用说明</view>
      <view class="guide">
        <view class="guide-item">1. 先把文件发到微信「文件传输助手」（或任意聊天）。小程序受平台限制，无法直接打开手机文件管理器。</view>
        <view class="guide-item">2. 点下方「从聊天选择」，选中刚发送的文件。支持 MD / HTML / DOCX / PDF；MD/HTML/DOCX ≤10MB，PDF ≤2MB。若提示隐私相关失败，需在小程序后台「用户隐私保护指引」声明「选中的文件」，并在弹窗中同意。</view>
        <view class="guide-item">3. 选择目标格式并转换。文件会短暂上传云端处理，完成后删除，不长期保存。</view>
        <view class="guide-item">4. PDF 限制：仅提取文本层（扫描件/纯图片无效）；体积须 ≤2MB（云函数内存固定 256MB）；转 Word/其他格式为纯文本重排，非原版式。</view>
      </view>
    </view>

    <view class="card">
      <view class="row-between">
        <view class="card-title no-margin">源文件</view>
        <button class="btn btn-plain btn-small" @click="pick">{{ picked ? '重新选择' : '从聊天选择' }}</button>
      </view>
      <template v-if="picked">
        <view class="meta gap">
          <text class="name">{{ picked.name }}</text>
          <text class="size">{{ formatBytes(picked.size) }}</text>
        </view>
        <view class="muted">格式：{{ DOC_FORMAT_LABELS[picked.format] }}</view>
      </template>
      <view v-else class="empty">按上方说明，先发到文件传输助手，再从聊天选择。</view>
    </view>

    <view v-if="picked && targets.length" class="card">
      <view class="card-title">目标格式</view>
      <picker mode="selector" :range="targetLabels" :value="targetIndex" @change="targetIndex = Number($event.detail.value); result = null; previewText = ''">
        <view class="picker-box">{{ targetLabels[targetIndex] }} ▾</view>
      </picker>
      <view class="muted gap">{{ pdfNote }}</view>
      <button class="btn gap" :disabled="busy" @click="runConvert">{{ busy ? '转换中…' : '开始转换' }}</button>
    </view>

    <view v-if="picked" class="card">
      <view class="row-between">
        <view class="card-title no-margin">转换结果</view>
        <view v-if="result" class="badge">{{ DOC_FORMAT_LABELS[result.format] }}</view>
      </view>
      <view v-if="busy" class="empty">云端转换中，请稍候…</view>
      <template v-else-if="result">
        <view class="meta">
          <text class="name">{{ result.fileName }}</text>
          <text class="size good">{{ formatBytes(result.size) }}</text>
        </view>
        <view v-if="isTextResult && previewText" class="preview">{{ previewText }}</view>
        <view v-else class="muted gap">二进制文档请用系统应用打开查看。</view>
        <view class="actions gap">
          <button v-if="isTextResult" class="btn btn-plain" @click="copyResult">复制文本</button>
          <button class="btn" @click="openResult">打开文件</button>
        </view>
      </template>
      <view v-else class="empty">选择目标格式后开始转换。</view>
    </view>
  </tool-page>
</template>

<style lang="scss" scoped>
.no-margin { margin-bottom: 0; }
.gap { margin-top: 20rpx; }
.guide {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}
.guide-item {
  font-size: 26rpx;
  line-height: 1.55;
  color: var(--text-2);
}
.meta {
  display: flex;
  justify-content: space-between;
  gap: 16rpx;
  font-size: 26rpx;
  color: var(--text-2);
  .name {
    flex: 1;
    font-weight: 600;
    color: var(--text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .size { flex-shrink: 0; font-weight: 700; color: var(--text); }
  .good { color: #65a30d; }
}
.empty {
  padding: 60rpx 0;
  text-align: center;
  color: var(--text-3);
  font-size: 26rpx;
  line-height: 1.6;
}
.badge {
  background-color: rgba(14, 165, 233, 0.15);
  color: #0284c7;
  font-weight: 700;
  font-size: 24rpx;
  border-radius: 10rpx;
  padding: 6rpx 16rpx;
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
.preview {
  margin-top: 20rpx;
  max-height: 420rpx;
  overflow-y: auto;
  padding: 20rpx;
  border-radius: 12rpx;
  background-color: var(--bg);
  border: 1rpx solid var(--border);
  font-size: 24rpx;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--text-2);
}
.actions {
  display: flex;
  gap: 16rpx;
  button { flex: 1; }
}
</style>
