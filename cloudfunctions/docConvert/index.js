/*
 * Original for 随手口袋工具 (GPL-3.0).
 * 文档格式转换云函数：下载临时文件 → HTML 中枢转换 → 内容安全抽检 → 上传结果。
 */
const cloud = require('wx-server-sdk')
const { convertBuffer } = require('./convert/hub')
const { MIME, resultFileName } = require('./convert/formats')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const RISKY_ERRCODE = 87014
const MAX_BYTES = 10 * 1024 * 1024
/** WeChat CF memory is hard-capped at 256MB; complex PDFs can OOM even under 2MB. */
const MAX_PDF_BYTES = 2 * 1024 * 1024

function codeOf(obj) {
  if (!obj) return undefined
  if (obj.errCode !== undefined) return obj.errCode
  if (obj.errcode !== undefined) return obj.errcode
  return obj.code
}

async function assertTextSafe(content, openid) {
  try {
    const res = await cloud.openapi.security.msgSecCheck({
      openid,
      scene: 2,
      version: 2,
      content: String(content || ' ').slice(0, 2500) || ' ',
    })
    if (codeOf(res) === RISKY_ERRCODE) return false
    const suggest = res && res.result && res.result.suggest
    if (suggest && suggest !== 'pass') return false
    return true
  }
  catch (err) {
    if (codeOf(err) === RISKY_ERRCODE) return false
    return true
  }
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  const { fileID, from, to, fileName } = event || {}
  if (!fileID || !from || !to) {
    return { ok: false, error: 'missing fileID/from/to' }
  }

  let inputDeleted = false
  try {
    const downloaded = await cloud.downloadFile({ fileID })
    const fileContent = downloaded.fileContent
    if (!fileContent || !fileContent.length) {
      return { ok: false, error: 'empty file' }
    }
    if (fileContent.length > MAX_BYTES) {
      return { ok: false, error: 'file too large (max 10MB)' }
    }
    const fromNorm = String(from || '').toLowerCase()
    if (fromNorm === 'pdf' && fileContent.length > MAX_PDF_BYTES) {
      return { ok: false, error: 'PDF too large for cloud memory (max 2MB)' }
    }

    const { buffer, to: target, previewText } = await convertBuffer(fileContent, from, to)
    const safe = await assertTextSafe(previewText, OPENID)
    if (!safe) {
      return { ok: false, error: 'content blocked by security check' }
    }

    const outName = resultFileName(fileName || 'document', target)
    const cloudPath = `doc-convert/out/${Date.now()}-${Math.random().toString(36).slice(2)}.${outName.split('.').pop()}`
    const uploaded = await cloud.uploadFile({
      cloudPath,
      fileContent: buffer,
    })

    try {
      await cloud.deleteFile({ fileList: [fileID] })
      inputDeleted = true
    }
    catch (_) { /* client may also cleanup */ }

    return {
      ok: true,
      fileID: uploaded.fileID,
      fileName: outName,
      size: buffer.length,
      mime: MIME[target],
      format: target,
    }
  }
  catch (err) {
    const message = (err && err.message) || String(err)
    return { ok: false, error: message }
  }
  finally {
    if (!inputDeleted && fileID) {
      try { await cloud.deleteFile({ fileList: [fileID] }) }
      catch (_) { /* ignore */ }
    }
  }
}
