/**
 * Post-build: copy JS modules unused by main package into the subpackage(s)
 * that need them, rewrite require() paths, delete originals from main.
 * Fixes WeChat audit:「主包内不应存在主包未使用的JS文件」.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const REQ_RE = /require\("([^"]+)"\)/g
const LAZY_RE = /"((?:\.\.\/)+[^"]+\.js)"/g

function listJs(root) {
  const out = []
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (name === 'cloudfunctions' || name === 'node_modules') continue
      const abs = path.join(dir, name)
      const st = statSync(abs)
      if (st.isDirectory()) walk(abs)
      else if (name.endsWith('.js')) out.push(abs)
    }
  }
  walk(root)
  return out
}

function toRel(root, abs) {
  return path.relative(root, abs).split(path.sep).join('/')
}

function resolveReq(root, fromRel, req) {
  if (!req.startsWith('.')) return null
  const abs = path.resolve(root, path.dirname(fromRel), req)
  for (const c of [abs, abs.endsWith('.js') ? abs : `${abs}.js`]) {
    if (!c.startsWith(root + path.sep)) continue
    if (existsSync(c) && c.endsWith('.js')) return toRel(root, c)
  }
  return null
}

/** Join without filesystem; returns root-relative .js path or null. */
function joinRel(fromRel, req) {
  if (!req.startsWith('.')) return null
  let rel = path.posix.normalize(path.posix.join(path.posix.dirname(fromRel), req))
  if (rel.startsWith('../') || rel.startsWith('/')) return null
  if (!rel.endsWith('.js')) rel += '.js'
  return rel
}

function pkgOf(rel) {
  if (rel.startsWith('pages-tools-more/')) return 'pages-tools-more'
  if (rel.startsWith('pages-tools-cn/')) return 'pages-tools-cn'
  if (rel.startsWith('pages-tools/')) return 'pages-tools'
  return null
}

function isEvacuable(rel) {
  return (
    rel.startsWith('adapters/')
    || rel.startsWith('core/')
    || rel.startsWith('composables/')
    || rel.startsWith('config/')
  )
}

function relPosix(fromAbs, toAbs) {
  let rel = path.relative(path.dirname(fromAbs), toAbs).split(path.sep).join('/')
  if (!rel.startsWith('.')) rel = `./${rel}`
  return rel
}

function buildGraph(root) {
  const files = listJs(root)
  const deps = new Map()
  const importers = new Map()
  for (const abs of files) {
    const rel = toRel(root, abs)
    deps.set(rel, new Set())
    importers.set(rel, new Set())
  }
  for (const abs of files) {
    const rel = toRel(root, abs)
    const text = readFileSync(abs, 'utf8')
    for (const re of [REQ_RE, LAZY_RE]) {
      re.lastIndex = 0
      let m
      while ((m = re.exec(text))) {
        const dep = resolveReq(root, rel, m[1])
        if (!dep || !deps.has(dep)) continue
        deps.get(rel).add(dep)
        importers.get(dep).add(rel)
      }
    }
  }
  return { deps, importers }
}

function reachableFrom(deps, entries) {
  const seen = new Set(entries.filter((e) => deps.has(e)))
  const q = [...seen]
  while (q.length) {
    const cur = q.pop()
    for (const d of deps.get(cur) || []) {
      if (!seen.has(d)) {
        seen.add(d)
        q.push(d)
      }
    }
  }
  return seen
}

/**
 * Map a dependency (root-relative, pre-evacuate) to its new location for a given consumer package.
 */
function mapDep(depRel, filePkg, targets) {
  const pkgs = targets.get(depRel)
  if (!pkgs) return depRel // stays in main
  if (filePkg && pkgs.has(filePkg)) return `${filePkg}/${depRel}`
  if (pkgs.size === 1) return `${[...pkgs][0]}/${depRel}`
  // shared across packages but this consumer isn't one of them — keep main path
  return depRel
}

export function evacuateUnusedMainModules(outDir) {
  const root = path.resolve(outDir)
  if (!existsSync(path.join(root, 'app.js'))) return { copied: 0, rewritten: 0, removed: 0 }

  const { deps, importers } = buildGraph(root)
  const mainReachable = reachableFrom(deps, [
    'app.js',
    'pages/index/index.js',
    'pages/about/about.js',
    'pages/licenses/licenses.js',
  ])

  /** @type {Map<string, Set<string>>} */
  const targets = new Map()
  for (const rel of deps.keys()) {
    if (!isEvacuable(rel) || mainReachable.has(rel)) continue
    if ([...(importers.get(rel) || [])].some((i) => i.startsWith('components/'))) continue

    const pkgs = new Set()
    const stack = [...(importers.get(rel) || [])]
    const seen = new Set(stack)
    while (stack.length) {
      const imp = stack.pop()
      const p = pkgOf(imp)
      if (p) {
        pkgs.add(p)
        continue
      }
      if (mainReachable.has(imp) || imp.startsWith('components/')) continue
      for (const up of importers.get(imp) || []) {
        if (!seen.has(up)) {
          seen.add(up)
          stack.push(up)
        }
      }
    }
    if (pkgs.size) targets.set(rel, pkgs)
  }

  if (!targets.size) return { copied: 0, rewritten: 0, removed: 0 }

  let copied = 0
  /** @type {{abs:string, originalRel:string, pkg:string}[]} */
  const copies = []
  for (const [rel, pkgs] of targets) {
    const src = path.join(root, rel)
    if (!existsSync(src)) continue
    for (const pkg of pkgs) {
      const dest = path.join(root, pkg, rel)
      mkdirSync(path.dirname(dest), { recursive: true })
      copyFileSync(src, dest)
      copied++
      copies.push({ abs: dest, originalRel: rel, pkg })
    }
  }

  let rewritten = 0

  // Rewrite copied modules using ORIGINAL relative layout as the require base.
  for (const { abs, originalRel, pkg } of copies) {
    const text = readFileSync(abs, 'utf8')
    let changed = false
    const next = text.replace(REQ_RE, (full, req) => {
      const depRel = joinRel(originalRel, req)
      if (!depRel) return full
      const mapped = mapDep(depRel, pkg, targets)
      const out = relPosix(abs, path.join(root, mapped))
      if (out === req) return full
      changed = true
      return `require("${out}")`
    })
    if (changed) {
      writeFileSync(abs, next)
      rewritten++
    }
  }

  // Rewrite everyone else (pages / leftover main) when they still point at evacuated mains.
  const copyAbs = new Set(copies.map((c) => c.abs))
  for (const abs of listJs(root)) {
    if (copyAbs.has(abs)) continue
    const fileRel = toRel(root, abs)
    const filePkg = pkgOf(fileRel)
    const text = readFileSync(abs, 'utf8')
    let changed = false
    const next = text.replace(REQ_RE, (full, req) => {
      const depRel = joinRel(fileRel, req)
      if (!depRel || !targets.has(depRel)) return full
      const mapped = mapDep(depRel, filePkg, targets)
      const out = relPosix(abs, path.join(root, mapped))
      if (out === req) return full
      changed = true
      return `require("${out}")`
    })
    if (changed) {
      writeFileSync(abs, next)
      rewritten++
    }
  }

  let removed = 0
  for (const rel of targets.keys()) {
    const abs = path.join(root, rel)
    if (!existsSync(abs)) continue
    let stillNeeded = false
    for (const other of listJs(root)) {
      const otherRel = toRel(root, other)
      if (pkgOf(otherRel) || targets.has(otherRel)) continue
      const text = readFileSync(other, 'utf8')
      REQ_RE.lastIndex = 0
      let m
      while ((m = REQ_RE.exec(text))) {
        if (resolveReq(root, otherRel, m[1]) === rel) {
          stillNeeded = true
          break
        }
      }
      if (stillNeeded) break
    }
    if (stillNeeded) continue
    rmSync(abs, { force: true })
    removed++
    let dir = path.dirname(abs)
    while (dir.startsWith(root + path.sep)) {
      try {
        if (readdirSync(dir).length) break
        rmSync(dir)
      }
      catch {
        break
      }
      dir = path.dirname(dir)
    }
  }

  return { copied, rewritten, removed, modules: targets.size }
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isDirect) {
  const out = process.argv[2] || path.resolve('dist/build/mp-weixin')
  console.log('[mp-subpackage-evacuate]', evacuateUnusedMainModules(out))
}
