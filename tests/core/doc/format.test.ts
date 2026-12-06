import { describe, expect, it } from 'vitest'
import {
  detectDocFormat,
  normalizeDocFormat,
  resultFileName,
  targetFormats,
} from '@/core/doc/format'

describe('normalizeDocFormat', () => {
  it('归一常见别名', () => {
    expect(normalizeDocFormat('MD')).toBe('md')
    expect(normalizeDocFormat('.markdown')).toBe('md')
    expect(normalizeDocFormat('htm')).toBe('html')
    expect(normalizeDocFormat('docx')).toBe('docx')
    expect(normalizeDocFormat('pdf')).toBe('pdf')
  })
  it('不支持则抛错', () => {
    expect(() => normalizeDocFormat('doc')).toThrow(/unsupported/)
    expect(() => normalizeDocFormat('txt')).toThrow(/unsupported/)
  })
})

describe('detectDocFormat', () => {
  it('从文件名识别', () => {
    expect(detectDocFormat('a.b.Markdown')).toBe('md')
    expect(detectDocFormat('note.HTML')).toBe('html')
    expect(detectDocFormat('x.docx')).toBe('docx')
    expect(detectDocFormat('x.pdf')).toBe('pdf')
  })
  it('无法识别返回 null', () => {
    expect(detectDocFormat('noext')).toBeNull()
    expect(detectDocFormat('a.doc')).toBeNull()
  })
})

describe('targetFormats / resultFileName', () => {
  it('目标排除自身', () => {
    expect(targetFormats('md')).toEqual(['html', 'docx', 'pdf'])
  })
  it('结果文件名替换扩展名', () => {
    expect(resultFileName('报告.DOCX', 'pdf')).toBe('报告.pdf')
    expect(resultFileName('plain', 'md')).toBe('plain.md')
  })
})
