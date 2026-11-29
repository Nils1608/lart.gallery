/**
 * Baut die Demo-Datei: eine einzige HTML-Datei mit Daten, Bildern, Video, Ton und Schriften.
 *   pnpm demo            (Datenbank mit Platzhaltern muss laufen: pnpm seed)
 * Ergebnis: demo/.build/lart-demo.html
 */
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

import * as esbuild from 'esbuild'

const root = path.resolve(import.meta.dirname, '..')
const out = path.join(root, 'demo/.build')
fs.mkdirSync(out, { recursive: true })

if (!process.argv.includes('--skip-export')) {
  execSync('npx cross-env NODE_OPTIONS=--no-deprecation payload run demo/export.ts', {
    cwd: root,
    stdio: 'inherit',
  })
}

const js = await esbuild.build({
  entryPoints: [path.join(root, 'demo/main.tsx')],
  bundle: true,
  minify: true,
  write: false,
  format: 'iife',
  target: 'es2020',
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  alias: {
    'next/link': path.join(root, 'demo/shims/next-link.tsx'),
    'next/navigation': path.join(root, 'demo/shims/next-navigation.ts'),
    '@/lib/ics': path.join(root, 'demo/shims/ics.ts'),
  },
  logLevel: 'warning',
  logOverride: { 'unsupported-directive': 'silent' },
})

const font = (f) =>
  `data:font/woff2;base64,${fs.readFileSync(path.join(root, 'public/fonts', f)).toString('base64')}`
let css = [
  'src/app/(frontend)/[locale]/base.css',
  'src/app/(frontend)/[locale]/site.css',
  'demo/demo.css',
]
  .map((f) => fs.readFileSync(path.join(root, f), 'utf8'))
  .join('\n')
css = css.replace(/url\("?\/fonts\/([^")]+)"?\)/g, (_, f) => `url("${font(f)}")`)

const data = fs.readFileSync(path.join(out, 'data.json'), 'utf8').replace(/</g, '\\u003c')
const code = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')

const html = `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>L'ART – Demo</title>
<link rel="icon" href="data:image/svg+xml;base64,${fs.readFileSync(path.join(root, 'public/favicon.svg')).toString('base64')}">
<style>${css}</style>
</head>
<body>
<div id="root"></div>
<script type="application/json" id="lart-data">${data}</script>
<script>${code}</script>
</body>
</html>`
const file = path.join(out, 'lart-demo.html')
fs.writeFileSync(file, html)
console.log(`Demo-Datei: ${file} (${(fs.statSync(file).size / 1e6).toFixed(1)} MB)`)
