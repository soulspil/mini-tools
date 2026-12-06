const mammoth = require('mammoth')
const htmlToDocxLib = require('@turbodocx/html-to-docx')
const HTMLtoDOCX = htmlToDocxLib.default || htmlToDocxLib

async function docxToHtml(buffer) {
  const result = await mammoth.convertToHtml({ buffer })
  return result.value || ''
}

async function htmlToDocx(html) {
  const wrapped = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>${html || ''}</body></html>`
  const out = await HTMLtoDOCX(wrapped, null, {
    table: { row: { cantSplit: true } },
    footer: false,
    pageNumber: false,
  })
  return Buffer.isBuffer(out) ? out : Buffer.from(out)
}

module.exports = { docxToHtml, htmlToDocx }
