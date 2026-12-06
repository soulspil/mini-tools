import { describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
const root = join(dirname(fileURLToPath(import.meta.url)), '../../cloudfunctions/docConvert')

describe('docConvert formats helper', () => {
  it('normalize / resultFileName', () => {
    const { normalize, resultFileName } = require(join(root, 'convert/formats.js'))
    expect(normalize('HTML')).toBe('html')
    expect(resultFileName('a.md', 'pdf')).toBe('a.pdf')
  })
})

describe('docConvert md hub (no extra deps install required for md module alone)', () => {
  it('md ↔ html roundtrip keeps heading text', async () => {
    // marked/turndown live in CF package; skip if not installed locally
    let md: any
    try {
      md = require(join(root, 'convert/md.js'))
    }
    catch {
      return
    }
    const html = md.mdToHtml('# Hello\n\nworld')
    expect(html).toMatch(/Hello/)
    const back = md.htmlToMd(html)
    expect(back.toLowerCase()).toMatch(/hello/)
  })
})
