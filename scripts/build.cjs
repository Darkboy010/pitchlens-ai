const fs = require('node:fs'),
  path = require('node:path'),
  esbuild = require('esbuild')
const out = 'dist'
fs.mkdirSync(out, { recursive: true })
fs.cpSync('public', out, { recursive: true })
if (process.env.GMAIL_CLIENT_ID) {
  const id = process.env.GMAIL_CLIENT_ID
  if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(id)) throw Error('Invalid OAuth client ID')
  const manifest = JSON.parse(fs.readFileSync('dist/manifest.json'))
  manifest.permissions.push('identity')
  manifest.host_permissions = ['https://gmail.googleapis.com/*']
  manifest.oauth2 = { client_id: id, scopes: ['https://www.googleapis.com/auth/gmail.send'] }
  fs.writeFileSync('dist/manifest.json', JSON.stringify(manifest, null, 2))
}
const conf = {
  bundle: true,
  minify: true,
  target: 'chrome116',
  legalComments: 'none',
  nodePaths: (process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean),
  define: { 'process.env.NODE_ENV': '"production"' },
}
esbuild.buildSync({
  ...conf,
  entryPoints: ['src/app.jsx', 'src/worker.js', 'src/popup.js'],
  outdir: out,
})
let css = fs.readFileSync('src/theme.css', 'utf8')
fs.writeFileSync('dist/theme.css', css)
const shell = (mode, styles, scripts) =>
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>PitchLens AI</title>' +
  styles +
  '</head><body data-mode="' +
  mode +
  '"><div id="root"></div>' +
  scripts +
  '</body></html>'
for (let mode of ['dashboard', 'panel', 'popup'])
  fs.writeFileSync(
    out + '/' + mode + '.html',
    shell(
      mode,
      '<link rel="stylesheet" href="theme.css">',
      '<script src="' + (mode === 'popup' ? 'popup' : 'app') + '.js"></script>',
    ),
  )
fs.mkdirSync('release', { recursive: true })
for (let file of ['Inter-400.woff2', 'Inter-700.woff2'])
  css = css.replaceAll(file, 'data:font/woff2;base64,' + fs.readFileSync('public/' + file, 'base64'))
const script = fs.readFileSync('dist/app.js', 'utf8').replace(/<\/script/gi, '<\\/script')
const licenses = fs
  .readdirSync('public/licenses')
  .map((x) => x + '\n' + fs.readFileSync('public/licenses/' + x, 'utf8'))
  .join('\n')
  .replaceAll('--', '—')
fs.writeFileSync(
  'release/PitchLens.html',
  shell('standalone', '<style>' + css + '</style>', '<script>' + script + '</script>') +
    '\n<!--\n' +
    licenses +
    '\n-->',
)
console.log('Built dist/ and release/PitchLens.html')
