import { describe, expect, it } from 'vitest'
import { canvasExportSize, normalizeFormat } from '@/core/image/format'

describe('normalizeFormat', () => {
  it('归一 jpeg/jpg/png（大小写与空白）', () => {
    expect(normalizeFormat('jpg')).toBe('jpg')
    expect(normalizeFormat('JPEG')).toBe('jpg')
    expect(normalizeFormat(' png ')).toBe('png')
  })
  it('不支持的格式抛错', () => {
    expect(() => normalizeFormat('webp')).toThrow(/unsupported/)
    expect(() => normalizeFormat('')).toThrow(/unsupported/)
  })
})

describe('canvasExportSize', () => {
  it('默认长边上限 4096，不放大', () => {
    expect(canvasExportSize(1000, 500)).toEqual({ width: 1000, height: 500 })
  })
  it('超出上限等比缩小', () => {
    expect(canvasExportSize(8000, 6000)).toEqual({ width: 4096, height: 3072 })
  })
  it('可自定义 maxEdge', () => {
    expect(canvasExportSize(4000, 3000, 1000)).toEqual({ width: 1000, height: 750 })
  })
})
