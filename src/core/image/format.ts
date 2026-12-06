/*
 * Original for 随手口袋工具 (GPL-3.0). 图片格式转换纯逻辑：格式归一化 / 导出画布限边。
 */

import { targetSize, type ImageSize } from './compress'

export type ImageFormat = 'jpg' | 'png'

export const DEFAULT_MAX_EDGE = 4096

export function normalizeFormat(input: string): ImageFormat {
  const v = input.trim().toLowerCase()
  if (v === 'jpg' || v === 'jpeg') return 'jpg'
  if (v === 'png') return 'png'
  throw new Error(`unsupported image format: ${input}`)
}

export function canvasExportSize(
  width: number,
  height: number,
  maxEdge: number = DEFAULT_MAX_EDGE,
): ImageSize {
  return targetSize(width, height, maxEdge)
}
