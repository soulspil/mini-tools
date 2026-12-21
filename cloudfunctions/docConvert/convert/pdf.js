const PDFDocument = require('pdfkit')
const path = require('path')

const MAX_PAGES = 80
/** Bundled GB2312-coverage font: pdfkit's default Helvetica cannot encode CJK. */
const PDF_FONT = path.join(__dirname, '../fonts/NotoSansSC-Regular.ttf')

/**
 * WeChat CF is Node 16: several Web/Node17+ APIs are missing as *lexical* globals.
 * Assigning globalThis.X does NOT create bare identifier X, so pdfjs-serverless's
 * bare ReadableStream / structuredClone / DOMMatrix still throw. Polyfill + rewrite.
 */
const PDFJS_BARE_GLOBALS = [
  'structuredClone',
  'ReadableStream',
  'WritableStream',
  'TransformStream',
  'ByteLengthQueuingStrategy',
  'CountQueuingStrategy',
  'DOMMatrix',
  'FinalizationRegistry',
  'OffscreenCanvas',
  'createImageBitmap',
  'ImageData',
  'Path2D',
]

function assignGlobal(name, value) {
  globalThis[name] = value
  if (typeof global !== 'undefined') global[name] = value
}

function ensureStructuredClone() {
  if (typeof globalThis.structuredClone === 'function') return
  function clone(value) {
    if (value === undefined || value === null) return value
    if (typeof value !== 'object') return value
    if (typeof Buffer !== 'undefined' && Buffer.isBuffer(value)) {
      return Buffer.from(value)
    }
    if (ArrayBuffer.isView(value)) {
      return new value.constructor(
        value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength),
      )
    }
    if (value instanceof ArrayBuffer) return value.slice(0)
    if (value instanceof Date) return new Date(value.getTime())
    if (Array.isArray(value)) return value.map(v => clone(v))
    if (value instanceof Map) {
      const out = new Map()
      value.forEach((v, k) => out.set(clone(k), clone(v)))
      return out
    }
    if (value instanceof Set) {
      const out = new Set()
      value.forEach(v => out.add(clone(v)))
      return out
    }
    const proto = Object.getPrototypeOf(value)
    if (proto !== Object.prototype && proto !== null) {
      try {
        return JSON.parse(JSON.stringify(value))
      }
      catch {
        return value
      }
    }
    const out = {}
    for (const key of Object.keys(value)) {
      out[key] = clone(value[key])
    }
    return out
  }
  // Ignore transfer options — text extract path does not need them.
  assignGlobal('structuredClone', (value, _opts) => clone(value))
}

function ensureWebStreams() {
  const names = [
    'ReadableStream',
    'WritableStream',
    'TransformStream',
    'ByteLengthQueuingStrategy',
    'CountQueuingStrategy',
  ]
  const apply = (web) => {
    if (!web) return false
    let ok = false
    for (const name of names) {
      if (typeof globalThis[name] === 'undefined' && typeof web[name] !== 'undefined') {
        assignGlobal(name, web[name])
        ok = true
      }
    }
    return ok || typeof globalThis.ReadableStream === 'function'
  }
  if (typeof globalThis.ReadableStream === 'function') return
  try {
    if (apply(require('stream/web'))) return
  }
  catch { /* WeChat CF / older Node may lack stream/web */ }
  try {
    // Pure-JS fallback for environments without stream/web.
    apply(require('web-streams-polyfill'))
  }
  catch { /* ignore */ }
}

function ensureDomStubs() {
  if (typeof globalThis.DOMMatrix === 'undefined') {
    assignGlobal(
      'DOMMatrix',
      class DOMMatrix {
        constructor() {}
        scaleSelf() {
          return this
        }
        translateSelf() {
          return this
        }
      },
    )
  }
  if (typeof globalThis.FinalizationRegistry === 'undefined') {
    assignGlobal(
      'FinalizationRegistry',
      class FinalizationRegistry {
        register() {}
        unregister() {}
      },
    )
  }
  if (typeof globalThis.OffscreenCanvas === 'undefined') {
    assignGlobal(
      'OffscreenCanvas',
      class OffscreenCanvas {
        constructor(w, h) {
          this.width = w
          this.height = h
        }
        getContext() {
          return null
        }
      },
    )
  }
  if (typeof globalThis.Path2D === 'undefined') {
    assignGlobal(
      'Path2D',
      class Path2D {
        rect() {}
      },
    )
  }
  if (typeof globalThis.ImageData === 'undefined') {
    assignGlobal(
      'ImageData',
      class ImageData {
        constructor(data, w, h) {
          this.data = data
          this.width = w
          this.height = h
        }
      },
    )
  }
  if (typeof globalThis.createImageBitmap === 'undefined') {
    assignGlobal('createImageBitmap', async () => {
      throw new Error('createImageBitmap unavailable')
    })
  }
}

function patchPdfjsBareGlobals(source) {
  let out = source
  for (const name of PDFJS_BARE_GLOBALS) {
    out = out.replace(new RegExp(`(?<![\\w.$])${name}\\b`, 'g'), `globalThis.${name}`)
  }
  return out
}

function ensurePdfjsGlobals() {
  ensureStructuredClone()
  ensureWebStreams()
  ensureDomStubs()
}

async function loadGetDocument() {
  ensurePdfjsGlobals()
  if (typeof globalThis.ReadableStream !== 'function') {
    throw new Error('ReadableStream unavailable after polyfill')
  }
  const fs = require('fs')
  const { pathToFileURL } = require('url')
  // Prefer pre-patched vendor (bare web globals rewritten to globalThis.*).
  const vendor = path.join(__dirname, '../vendor/pdfjs-patched.mjs')
  let mod
  if (fs.existsSync(vendor)) {
    mod = await import(pathToFileURL(vendor).href)
  }
  else {
    // Fallback: patch pdfjs-serverless into /tmp at runtime.
    const src = path.join(__dirname, '../node_modules/pdfjs-serverless/dist/index.mjs')
    const patched = patchPdfjsBareGlobals(fs.readFileSync(src, 'utf8'))
    const dest = path.join('/tmp', `pdfjs-serverless-${process.pid}.mjs`)
    fs.writeFileSync(dest, patched)
    mod = await import(pathToFileURL(dest).href)
  }
  const getDocument = mod.getDocument || (mod.default && mod.default.getDocument)
  if (typeof getDocument !== 'function') {
    throw new Error('pdfjs-serverless getDocument unavailable')
  }
  return getDocument
}

async function pdfToText(buffer) {
  try {
    const getDocument = await loadGetDocument()
    const data = Buffer.isBuffer(buffer)
      ? new Uint8Array(buffer)
      : new Uint8Array(Buffer.from(buffer))

    const loadingTask = getDocument({
      data,
      useSystemFonts: true,
      disableFontFace: true,
      isEvalSupported: false,
      maxImageSize: 1024 * 1024,
      verbosity: 0,
    })

    try {
      const doc = await loadingTask.promise
      const pageCount = Math.min(doc.numPages || 0, MAX_PAGES)
      const parts = []

      for (let i = 1; i <= pageCount; i++) {
        const page = await doc.getPage(i)
        try {
          const content = await page.getTextContent({ includeMarkedContent: false })
          let line = ''
          for (const item of content.items || []) {
            if (!item || typeof item.str !== 'string') continue
            line += item.str
            if (item.hasEOL) line += '\n'
          }
          parts.push(line.trimEnd())
        }
        finally {
          try { page.cleanup() }
          catch (_) { /* ignore */ }
        }
      }

      try { await doc.destroy() }
      catch (_) { /* ignore */ }

      return parts.join('\n\n').trim()
    }
    finally {
      try { await loadingTask.destroy() }
      catch (_) { /* ignore */ }
    }
  }
  catch (err) {
    const msg = (err && err.message) || String(err)
    throw new Error(`[docConvert/pdf] ${msg}`)
  }
}

function textToHtml(text) {
  const escaped = String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
  const paras = escaped
    .split(/\n{2,}/)
    .map(p => p.replace(/\n/g, '<br>'))
    .filter(Boolean)
  if (!paras.length) return '<p></p>'
  return paras.map(p => `<p>${p}</p>`).join('\n')
}

function stripTags(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/h[1-6]>/gi, '\n\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function htmlToPdf(html) {
  const text = stripTags(html)
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' })
    const chunks = []
    doc.on('data', chunk => chunks.push(chunk))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
    doc.font(PDF_FONT).fontSize(12)
    if (text) {
      doc.text(text, { align: 'left', lineGap: 4 })
    }
    else {
      doc.text(' ')
    }
    doc.end()
  })
}

module.exports = { pdfToText, textToHtml, htmlToPdf }
