// Stage only the opt-in entry and version-specific resources. The live player,
// scores, recordings, and root version.json are deliberately outside this build.
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
const root = process.env.PIANORA_PREVIEW_ROOT
assert(
  root,
  'Set PIANORA_PREVIEW_ROOT to the Pianora directory in the Pages worktree',
)
const target = path.join(root, 'preview-1.1.2')
const read = (f) => fs.readFileSync('dist/' + f, 'utf8')
const version = JSON.parse(read('version.json'))
assert.equal(version.version, '1.1.2')
assert.match(version.phase, /候选版/)
assert.equal(
  JSON.parse(fs.readFileSync(path.join(root, 'version.json'))).version,
  '1.1.1',
)
fs.mkdirSync(target, { recursive: true })
fs.cpSync('dist/assets', path.join(target, 'assets'), { recursive: true })
for (const f of ['version.json', 'NOTICE.txt', 'noise.svg'])
  fs.copyFileSync('dist/' + f, path.join(target, f))
fs.writeFileSync(
  path.join(target, 'report.html'),
  read('report.html')
    .replace('href="./"', 'href="../preview-1.1.2.html"')
    .replace('href="report-111.html"', 'href="../report.html"'),
)
const html = read('index.html')
  .replaceAll('./assets/', './preview-1.1.2/assets/')
  .replace(/ +<link rel="manifest".*?>/, '')
  .replace(
    '<title>琴序 · Pianora</title>',
    '<title>琴序 V1.1.2 · 识别重生候选版</title>',
  )
assert.match(html, /preview-1\.1\.2\/assets\/index-.*\.js/)
fs.writeFileSync(path.join(root, 'preview-1.1.2.html'), html)
