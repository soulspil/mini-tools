/*
 * Original for 随手口袋工具 (GPL-3.0).
 * 图片内容安全：上传临时文件→云函数调用微信内容安全接口→检测后立即删除云端文件，不存储。
 */

const CLOUD_ENV = 'pocket-tools-d7g40wn2n0324d9b6'
let inited = false

function getCloud(): any | null {
  const w = (globalThis as any).wx
  if (!w || !w.cloud) return null
  if (!inited) {
    w.cloud.init({ env: CLOUD_ENV, traceUser: false })
    inited = true
  }
  return w.cloud
}

export async function checkImageSafe(filePath: string): Promise<boolean> {
  const cloud = getCloud()
  if (!cloud) return true
  let fileID = ''
  try {
    const up = await cloud.uploadFile({
      cloudPath: `sec-check/${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`,
      filePath,
    })
    fileID = up.fileID
    const res = await cloud.callFunction({ name: 'secCheck', data: { type: 'image', fileID } })
    return res?.result?.safe !== false
  }
  catch {
    return true
  }
  finally {
    if (fileID) cloud.deleteFile({ fileList: [fileID] }).catch(() => {})
  }
}