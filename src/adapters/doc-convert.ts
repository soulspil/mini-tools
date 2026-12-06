/*
 * Original for 随手口袋工具 (GPL-3.0).
 * 文档转换适配：选聊天文件 → 上传云存储 → 调 docConvert → 下载/打开 → 清理临时文件。
 */

import {
  detectDocFormat,
  DOC_EXT,
  DOC_FORMAT_LABELS,
  DOC_MIME,
  MAX_DOC_BYTES,
  MAX_PDF_BYTES,
  normalizeDocFormat,
  resultFileName,
  targetFormats,
  type DocFormat,
} from '@/core/doc/format'

const CLOUD_ENV = 'pocket-tools-d7g40wn2n0324d9b6'
let inited = false

export interface PickedDoc {
  path: string
  name: string
  size: number
  format: DocFormat
}

export interface ConvertedDoc {
  fileID: string
  localPath: string
  fileName: string
  size: number
  format: DocFormat
  mime: string
}

function getCloud(): any | null {
  // #ifdef MP-WEIXIN
  const w = (globalThis as any).wx
  if (!w || !w.cloud) return null
  if (!inited) {
    w.cloud.init({ env: CLOUD_ENV, traceUser: false })
    inited = true
  }
  return w.cloud
  // #endif
  // #ifndef MP-WEIXIN
  return null
  // #endif
}

export function pickDocument(): Promise<PickedDoc> {
  return new Promise((resolve, reject) => {
    // #ifdef MP-WEIXIN
    // 真机勿依赖 extension 过滤（部分基础库会直接 fail）；选后再校验格式。
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      success: (res) => {
        const f = res.tempFiles?.[0]
        if (!f) {
          reject(new Error('no file'))
          return
        }
        if (f.size > MAX_DOC_BYTES) {
          reject(new Error('file too large'))
          return
        }
        const format = detectDocFormat(f.name)
        if (!format) {
          reject(new Error('unsupported format'))
          return
        }
        if (format === 'pdf' && f.size > MAX_PDF_BYTES) {
          reject(new Error('pdf too large'))
          return
        }
        resolve({ path: f.path, name: f.name, size: f.size, format })
      },
      fail: (err) => {
        const msg = String((err as any)?.errMsg || (err as any)?.message || err || '')
        reject(Object.assign(new Error(msg || 'chooseMessageFile fail'), { errMsg: msg }))
      },
    })
    // #endif
    // #ifndef MP-WEIXIN
    reject(new Error('only mp-weixin'))
    // #endif
  })
}

export async function convertDocument(
  picked: PickedDoc,
  toInput: string,
): Promise<ConvertedDoc> {
  const cloud = getCloud()
  if (!cloud) throw new Error('cloud unavailable')
  const to = normalizeDocFormat(toInput)
  if (to === picked.format) throw new Error('same format')

  const ext = DOC_EXT[picked.format]
  const cloudPath = `doc-convert/in/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
  const up = await cloud.uploadFile({ cloudPath, filePath: picked.path })
  const fileID = up.fileID as string

  try {
    const res = await cloud.callFunction({
      name: 'docConvert',
      data: {
        fileID,
        from: picked.format,
        to,
        fileName: picked.name,
      },
    })
    const result = res?.result
    if (!result?.ok || !result.fileID) {
      throw new Error(result?.error || 'convert failed')
    }

    const dl = await cloud.downloadFile({ fileID: result.fileID })
    const localPath = dl.tempFilePath as string
    return {
      fileID: result.fileID,
      localPath,
      fileName: result.fileName || resultFileName(picked.name, to),
      size: result.size ?? 0,
      format: normalizeDocFormat(result.format || to),
      mime: result.mime || DOC_MIME[to],
    }
  }
  catch (e) {
    await cleanup([fileID])
    throw e
  }
}

export async function openDocument(filePath: string, format: DocFormat): Promise<void> {
  const fileType = format === 'docx' ? 'docx' : format === 'pdf' ? 'pdf' : undefined
  await new Promise<void>((resolve, reject) => {
    uni.openDocument({
      filePath,
      showMenu: true,
      ...(fileType ? { fileType } : {}),
      success: () => resolve(),
      fail: reject,
    })
  })
}

export async function readTextFile(filePath: string): Promise<string> {
  // #ifdef MP-WEIXIN
  const fs = wx.getFileSystemManager()
  return new Promise((resolve, reject) => {
    fs.readFile({
      filePath,
      encoding: 'utf8',
      success: res => resolve(String(res.data || '')),
      fail: reject,
    })
  })
  // #endif
  // #ifndef MP-WEIXIN
  throw new Error('only mp-weixin')
  // #endif
}

export async function cleanup(fileIDs: string[]): Promise<void> {
  const ids = fileIDs.filter(Boolean)
  if (!ids.length) return
  const cloud = getCloud()
  if (!cloud) return
  try {
    await cloud.deleteFile({ fileList: ids })
  }
  catch {
    /* ignore */
  }
}

export { DOC_FORMAT_LABELS, DOC_MIME, MAX_DOC_BYTES, MAX_PDF_BYTES, targetFormats, type DocFormat }
