import { afterEach, describe, expect, it, vi } from 'vitest'
import { checkImageSafe } from '@/adapters/sec-check'

function mockCloud(result: any) {
  const cloud = {
    init: vi.fn(),
    uploadFile: vi.fn().mockResolvedValue({ fileID: 'cloud://f1' }),
    callFunction: vi.fn().mockResolvedValue({ result }),
    deleteFile: vi.fn().mockResolvedValue({}),
  }
  ;(globalThis as any).wx = { cloud }
  return cloud
}

describe('sec-check adapter (image content safety via cloud)', () => {
  afterEach(() => {
    delete (globalThis as any).wx
  })

  it('skips (returns true) when wx.cloud is unavailable', async () => {
    ;(globalThis as any).wx = {}
    expect(await checkImageSafe('/tmp/a.jpg')).toBe(true)
  })

  it('returns true when the cloud function reports safe', async () => {
    const cloud = mockCloud({ safe: true })
    expect(await checkImageSafe('/tmp/a.jpg')).toBe(true)
    expect(cloud.uploadFile).toHaveBeenCalled()
    expect(cloud.deleteFile).toHaveBeenCalledWith({ fileList: ['cloud://f1'] })
  })

  it('returns false when the cloud function reports unsafe', async () => {
    mockCloud({ safe: false })
    expect(await checkImageSafe('/tmp/a.jpg')).toBe(false)
  })

  it('treats a malformed result as safe (does not break the tool)', async () => {
    mockCloud({})
    expect(await checkImageSafe('/tmp/a.jpg')).toBe(true)
  })

  it('cleans up the uploaded file even when the check throws', async () => {
    const cloud = mockCloud({ errcode: 0 })
    cloud.callFunction.mockRejectedValue(new Error('net'))
    expect(await checkImageSafe('/tmp/a.jpg')).toBe(true)
    expect(cloud.deleteFile).toHaveBeenCalled()
  })
})