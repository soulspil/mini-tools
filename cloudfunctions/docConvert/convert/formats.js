const ALIASES = {
  md: 'md',
  markdown: 'md',
  html: 'html',
  htm: 'html',
  docx: 'docx',
  pdf: 'pdf',
}

const MIME = {
  md: 'text/markdown',
  html: 'text/html',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pdf: 'application/pdf',
}

const EXT = {
  md: 'md',
  html: 'html',
  docx: 'docx',
  pdf: 'pdf',
}

function normalize(input) {
  const key = String(input || '').trim().toLowerCase().replace(/^\./, '')
  const hit = ALIASES[key]
  if (!hit) throw new Error(`unsupported doc format: ${input}`)
  return hit
}

function resultFileName(sourceName, to) {
  const base = String(sourceName || 'document').replace(/\.[^.]+$/, '') || 'document'
  return `${base}.${EXT[to]}`
}

module.exports = { normalize, MIME, EXT, resultFileName }