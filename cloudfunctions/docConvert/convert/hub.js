const { normalize } = require('./formats')

async function toHtml(from, buffer) {
  if (from === 'html') return buffer.toString('utf8')
  if (from === 'md') {
    const { mdToHtml } = require('./md')
    return mdToHtml(buffer.toString('utf8'))
  }
  if (from === 'docx') {
    const { docxToHtml } = require('./docx')
    return docxToHtml(buffer)
  }
  if (from === 'pdf') {
    const { pdfToText, textToHtml } = require('./pdf')
    return textToHtml(await pdfToText(buffer))
  }
  throw new Error(`unsupported source: ${from}`)
}

async function fromHtml(to, html) {
  if (to === 'html') return Buffer.from(html, 'utf8')
  if (to === 'md') {
    const { htmlToMd } = require('./md')
    return Buffer.from(htmlToMd(html), 'utf8')
  }
  if (to === 'docx') {
    const { htmlToDocx } = require('./docx')
    return htmlToDocx(html)
  }
  if (to === 'pdf') {
    const { htmlToPdf } = require('./pdf')
    return htmlToPdf(html)
  }
  throw new Error(`unsupported target: ${to}`)
}

async function convertBuffer(buffer, fromInput, toInput) {
  const from = normalize(fromInput)
  const to = normalize(toInput)
  if (from === to) throw new Error('source and target format must differ')

  // PDF→DOCX: skip heavy html-to-docx (WeChat CF hard-caps memory at 256MB).
  if (from === 'pdf' && to === 'docx') {
    const { pdfToText } = require('./pdf')
    const { textToDocx } = require('./text-docx')
    const text = await pdfToText(buffer)
    const out = await textToDocx(text)
    return { buffer: out, from, to, previewText: String(text || '').slice(0, 2500) }
  }

  const html = await toHtml(from, buffer)
  const out = await fromHtml(to, html)
  return { buffer: out, from, to, previewText: stripForPreview(html) }
}

function stripForPreview(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 2500)
}

module.exports = { convertBuffer, toHtml, fromHtml }
