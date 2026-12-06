/*
 * Original for 随手口袋工具 (GPL-3.0). 文档格式：归一化 / 扩展名 / MIME / 目标列表。
 */

export type DocFormat = 'md' | 'html' | 'docx' | 'pdf'

const ALIASES: Record<string, DocFormat> = {
  md: 'md',
  markdown: 'md',
  html: 'html',
  htm: 'html',
  docx: 'docx',
  pdf: 'pdf',
}

export const DOC_FORMATS: DocFormat[] = ['md', 'html', 'docx', 'pdf']

export const DOC_FORMAT_LABELS: Record<DocFormat, string> = {
  md: 'Markdown',
  html: 'HTML',
  docx: 'Word (DOCX)',
  pdf: 'PDF',
}

export const DOC_MIME: Record<DocFormat, string> = {
  md: 'text/markdown',
  html: 'text/html',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pdf: 'application/pdf',
}

export const DOC_EXT: Record<DocFormat, string> = {
  md: 'md',
  html: 'html',
  docx: 'docx',
  pdf: 'pdf',
}

export const MAX_DOC_BYTES = 10 * 1024 * 1024
/** PDF 解析占内存大；微信云函数固定 256MB，输入过大易 OOM。 */
export const MAX_PDF_BYTES = 2 * 1024 * 1024

export function normalizeDocFormat(input: string): DocFormat {
  const key = input.trim().toLowerCase().replace(/^\./, '')
  const hit = ALIASES[key]
  if (!hit) throw new Error(`unsupported doc format: ${input}`)
  return hit
}

export function detectDocFormat(fileName: string): DocFormat | null {
  const base = fileName.trim().toLowerCase()
  const i = base.lastIndexOf('.')
  if (i < 0) return null
  try {
    return normalizeDocFormat(base.slice(i + 1))
  }
  catch {
    return null
  }
}

export function targetFormats(from: DocFormat): DocFormat[] {
  return DOC_FORMATS.filter(f => f !== from)
}

export function resultFileName(sourceName: string, to: DocFormat): string {
  const base = sourceName.replace(/\.[^.]+$/, '') || 'document'
  return `${base}.${DOC_EXT[to]}`
}
