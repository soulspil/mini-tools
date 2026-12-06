/*
 * Original for 随手口袋工具 (GPL-3.0).
 * 真机 JSC 缺 TextEncoder / structuredClone；尽早挂到全部全局对象。
 * 注意：模块里给 globalThis 赋值不一定产生裸标识符绑定，调用方需走 globalThis.xxx。
 */

function getGlobals(): any[] {
  const out: any[] = []
  const push = (g: any) => {
    if (g && out.indexOf(g) < 0) out.push(g)
  }
  try {
    push(globalThis)
  }
  catch { /* ignore */ }
  try {
    // eslint-disable-next-line no-new-func
    push(Function('return this')())
  }
  catch { /* ignore */ }
  try {
    push(typeof global !== 'undefined' ? (global as any) : null)
  }
  catch { /* ignore */ }
  return out
}

function installTextEncoder(g: any) {
  if (typeof g.TextEncoder !== 'undefined') return
  g.TextEncoder = class {
    encode(s: string): Uint8Array {
      const bytes: number[] = []
      for (const ch of s) {
        const cp = ch.codePointAt(0)!
        if (cp < 0x80) bytes.push(cp)
        else if (cp < 0x800) bytes.push(0xC0 | (cp >> 6), 0x80 | (cp & 63))
        else if (cp < 0x10000) bytes.push(0xE0 | (cp >> 12), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63))
        else bytes.push(0xF0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63))
      }
      return new Uint8Array(bytes)
    }
  }
}

function installStructuredClone(g: any) {
  if (typeof g.structuredClone === 'function') return
  g.structuredClone = function structuredClonePolyfill<T>(value: T): T {
    if (typeof value !== 'object' || value === null) return value
    if (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView(value as any)) {
      const view = value as unknown as ArrayBufferView
      return new (view.constructor as any)(
        view.buffer.slice(0),
        view.byteOffset,
        (view as any).length ?? view.byteLength,
      )
    }
    try {
      return JSON.parse(JSON.stringify(value)) as T
    }
    catch {
      return value
    }
  }
}

for (const g of getGlobals()) {
  installTextEncoder(g)
  installStructuredClone(g)
}
