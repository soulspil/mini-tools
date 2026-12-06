// 随手口袋工具 (GPL-3.0) 内容安全云函数。
// 统一返回 { safe: boolean }：safe=false 表示判定违规（87014 / suggest 非 pass）。
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const RISKY_ERRCODE = 87014

function codeOf(obj) {
  if (!obj) return undefined
  if (obj.errCode !== undefined) return obj.errCode
  if (obj.errcode !== undefined) return obj.errcode
  return obj.code
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  try {
    if (event.type === 'text') {
      const res = await cloud.openapi.security.msgSecCheck({
        openid: OPENID,
        scene: 2,
        version: 2,
        content: String(event.content || '').slice(0, 2500),
      })
      if (codeOf(res) === RISKY_ERRCODE) return { safe: false }
      const suggest = res && res.result && res.result.suggest
      return { safe: suggest === 'pass' }
    }
    if (event.type === 'image') {
      const { fileContent } = await cloud.downloadFile({ fileID: event.fileID })
      const res = await cloud.openapi.security.imgSecCheck({
        media: { contentType: 'image/jpeg', value: fileContent },
      })
      return { safe: codeOf(res) !== RISKY_ERRCODE }
    }
    return { safe: true, error: 'unknown type' }
  }
  catch (err) {
    // 违规时接口抛错（err.errCode = 87014）；其余异常（额度/系统错误）放行，避免阻断本地工具。
    if (codeOf(err) === RISKY_ERRCODE) return { safe: false }
    return { safe: true, unavailable: codeOf(err) || (err && err.message) || 'error' }
  }
}
