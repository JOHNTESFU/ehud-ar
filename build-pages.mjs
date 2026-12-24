// Writes the small HTML pages. Heavy files come from the jsDelivr CDN at a fixed commit, with the copies here as backup.
import fs from 'fs'
const commit = process.argv[2]
const CDN = `https://cdn.jsdelivr.net/gh/JOHNTESFU/ehud-ar@${commit}/`
const css = fs.readFileSync('shared/ar.css', 'utf8').replaceAll('url(fonts/', `url(${CDN}shared/fonts/`).replace(/\/\*.*?\*\//g, '').replace(/\n/g, '')
const page = (v, {head = '', stage, credit = '', work = JSON.parse(fs.readFileSync('works/ehud.json')), folder = 'assets/'}) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>EHUD AR</title>
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
<script>function backup(el, src) { var s = document.createElement('script'); s.src = src; s.async = true; if (el.dataset.preloadChunks) s.dataset.preloadChunks = el.dataset.preloadChunks; document.head.appendChild(s) }</script>
${work.props || work.videos ? `<script>window.WORK = ${JSON.stringify({...work, folder})}</script>\n` : ''}${head}<style>${css}</style>
</head>
<body><div class="ar">
${stage}
<video id="art" crossorigin="anonymous" preload="none" playsinline webkit-playsinline hidden></video>
<div id="hint" role="status" hidden>${work.hint}</div>
<button id="sound" class="btn" hidden></button>
<main id="start">
<img src="${CDN}${folder}start.webp" onerror="this.onerror=null;this.src='../${folder}start.webp'" alt="${work.alt}" width="${work.width}" height="${work.height}">
<h1>${work.title}</h1>
<p>${work.steps}</p>
<p id="error" role="alert" hidden></p>
<button id="go" class="btn primary" disabled>Loading</button>
${credit}
</main></div>
<script src="${CDN}dist/${v}.js" crossorigin="anonymous" onerror="backup(this, '../dist/${v}.js')"></script>
</body></html>
`
const X = 'https://cdn.jsdelivr.net/npm/@8thwall/engine-binary@1.0.0/dist/'
const xr = {
  head: `<!-- This product includes the XR Engine software developed by Niantic Spatial, Inc.
Copyright © 2026 Niantic Spatial, Inc. All rights reserved.
License (including disclaimer of warranties): https://github.com/8thwall/engine/blob/main/LICENSE -->
<script src="${X}xr.js" async crossorigin="anonymous" data-preload-chunks="slam" onerror="backup(this, '../vendor/8thwall/xr.js')"></script>
<link rel="modulepreload" href="${X}xr-slam.js">
`,
  stage: '<canvas id="camerafeed"></canvas>',
  credit: '<p class="credit">Uses XR Engine, © 2026 Niantic Spatial, Inc. <a href="https://github.com/8thwall/engine/blob/main/LICENSE" target="_blank" rel="noopener">Licence and warranty disclaimer</a></p>',
}
fs.writeFileSync('8thwall/index.html', page('8thwall', xr))
// Every other artwork: works/NAME/ holds its files, and its page is /NAME/
for (const name of fs.readdirSync('works').filter((n) => fs.existsSync(`works/${n}/work.json`))) {
  fs.mkdirSync(name, {recursive: true})
  fs.writeFileSync(`${name}/index.html`, page('8thwall', {...xr, work: JSON.parse(fs.readFileSync(`works/${name}/work.json`)), folder: `works/${name}/`}))
}
fs.writeFileSync('mindar/index.html', page('mindar', {stage: '<div id="stage"></div>'}))

// The gallery (front page) and one page per mural with its QR code: /murals/NAME/
const works = [
  {...JSON.parse(fs.readFileSync('works/ehud.json')), slug: 'ehud', ar: '8thwall', folder: 'assets/', full: 'assets/art.jpg'},
  ...fs.readdirSync('works').filter((n) => fs.existsSync(`works/${n}/work.json`)).map((n) => (
    {...JSON.parse(fs.readFileSync(`works/${n}/work.json`)), slug: n, ar: n, folder: `works/${n}/`, full: `works/${n}/art.jpg`})),
].sort((a, b) => b.order - a.order) // newest first
// A designed QR code (qr.png and qr.webp beside the artwork) is used if there is one; otherwise a plain one is drawn.
const qr = (w) => fs.existsSync(w.folder + 'qr.png') && fs.existsSync(w.folder + 'qr.webp')
const site = (title, up, style, body) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${title}</title>
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
<style>${css}
.wrap{max-width:1280px;margin:auto;padding:36px max(20px,env(safe-area-inset-right)) 56px max(20px,env(safe-area-inset-left))}
.shot{display:block;width:100%;height:auto;background:var(--panel)}
${style}</style>
</head>
<body><main class="wrap">
${body}
</main></body></html>
`
const img = (w, file, up, extra = '') => `<img class="shot" src="${CDN}${file}" onerror="this.onerror=null;this.src='${up}${file}'" alt="${w.alt}" width="${w.width}" height="${w.height}"${extra}>`

fs.writeFileSync('index.html', site('EHUD AR Page', '', `
header{display:grid;gap:12px;margin-bottom:32px}header p{margin:0;font-size:16px;max-width:52ch}
.wall{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:32px 20px}
.wall li{flex:var(--r) 1 calc(var(--r)*190px);max-width:calc(var(--r)*380px)}
.wall a{display:block;text-decoration:none}
.wall .shot{border-radius:4px}
.wall h2{margin-top:14px}.wall a:hover h2,.wall a:focus-visible h2{color:var(--bad-text)}
.wall a:focus-visible{outline-offset:6px}`, `<header><h1>AR Page</h1><p class="muted">Choose a mural to see its QR code.</p></header>
<ul class="wall">
${works.map((w) => `<li style="--r:${(w.width / w.height).toFixed(3)}"><a href="murals/${w.slug}/">${img(w, w.folder + 'cover.webp', '')}<h2>${w.name}</h2></a></li>`).join('\n')}
</ul>`))

for (const w of works) {
  const up = '../../'
  fs.mkdirSync(`murals/${w.slug}`, {recursive: true})
  fs.writeFileSync(`murals/${w.slug}/index.html`, site(`${w.name}, EHUD AR Page`, up, `
.back{display:inline-flex;align-items:center;min-height:44px;text-decoration:none;color:var(--muted);font-weight:600}.back:hover{color:var(--fg)}
h1{margin:6px 0 24px;overflow-wrap:anywhere}
.cols{display:grid;grid-template-columns:${w.width > w.height ? 'minmax(0,1fr)' : 'auto'} 260px;gap:32px;align-items:start;justify-content:start}
.cols>.shot{width:auto;max-width:100%;max-height:84vh}
aside{display:grid;gap:14px}#qr{width:100%!important;height:auto!important;border-radius:8px;display:block}
aside ol{margin:0;padding-left:1.2em;display:grid;gap:6px;font-size:15px}
@media (max-width:820px){.cols{grid-template-columns:minmax(0,1fr)}aside{max-width:360px}}
@media (pointer:coarse){#open{order:-1;background:var(--accent);border-color:var(--accent)}#save{background:var(--panel-2);border-color:var(--line-2)}}`, `<a class="back" href="${up}">All murals</a>
<h1>${w.name}</h1>
<div class="cols">
${img(w, w.full, up)}
<aside>
${qr(w) ? `<img id="qr" src="${CDN}${w.folder}qr.webp" onerror="this.onerror=null;this.src='${up}${w.folder}qr.webp'" alt="QR code that opens ${w.name} in AR" width="640" height="640">` : `<canvas id="qr" role="img" aria-label="QR code that opens ${w.name} in AR"></canvas>`}
<button id="save" class="btn primary">Download QR code</button>
<a id="open" class="btn" href="${up}${w.ar}/">Open in AR</a>
<ol class="muted"><li>Scan the code with your phone.</li><li>Tap Start and allow the camera.</li><li>Point the phone at the mural, or at the picture on this page.</li>${(w.videos || []).length > 1 ? `<li>Scan again to see another of its ${w.videos.length} animations.</li>` : ''}</ol>
</aside>
</div>
${qr(w) ? `<script>
document.getElementById('save').onclick = async function () {
  var get = function (u) { return fetch(u).then(function (r) { if (!r.ok) throw 0; return r.blob() }) }
  var file = await get('${CDN}${w.folder}qr.png').catch(function () { return get('${up}${w.folder}qr.png') })
  var a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = '${w.slug}-ar-qr.png'
  a.click()
}
</script>` : `<script src="${CDN}vendor/qrcode.js" onerror="var s=document.createElement('script');s.src='${up}vendor/qrcode.js';s.onload=drawQR;document.head.appendChild(s)" onload="drawQR()" async></script>
<script>
function drawQR() {
  var link = document.getElementById('open').href, look = {margin: 4, errorCorrectionLevel: 'Q'}
  QRCode.toCanvas(document.getElementById('qr'), link, Object.assign({width: 520}, look))
  document.getElementById('save').onclick = async function () {
    var a = document.createElement('a')
    a.href = await QRCode.toDataURL(link, Object.assign({width: 2000}, look))
    a.download = '${w.slug}-ar-qr.png'
    a.click()
  }
}
</script>`}`))
}
