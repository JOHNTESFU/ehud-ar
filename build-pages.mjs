// Writes the small HTML pages. Heavy files come from the jsDelivr CDN at a fixed commit, with the copies here as backup.
import fs from 'fs'
const commit = process.argv[2]
const CDN = `https://cdn.jsdelivr.net/gh/JOHNTESFU/ehud-ar@${commit}/`
const css = fs.readFileSync('shared/ar.css', 'utf8').replaceAll('url(fonts/', `url(${CDN}shared/fonts/`).replace(/\/\*.*?\*\//g, '').replace(/\n/g, '')
const page = (v, {head = '', stage, credit = ''}) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>EHUD AR</title>
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
<script>function backup(el, src) { var s = document.createElement('script'); s.src = src; s.async = true; if (el.dataset.preloadChunks) s.dataset.preloadChunks = el.dataset.preloadChunks; document.head.appendChild(s) }</script>
${head}<style>${css}</style>
</head>
<body><div class="ar">
${stage}
<video id="art" crossorigin="anonymous" preload="none" playsinline webkit-playsinline hidden></video>
<div id="hint" role="status" hidden>Point your camera at the artwork</div>
<button id="sound" class="btn" hidden></button>
<main id="start">
<img src="${CDN}assets/start.webp" onerror="this.onerror=null;this.src='../assets/start.webp'" alt="The EHUD artwork: a woman in a VR headset and headphones" width="1088" height="768">
<h1>Bring it to life</h1>
<p>Tap start, allow the camera, then point your phone at the artwork.</p>
<p id="error" role="alert" hidden></p>
<button id="go" class="btn primary" disabled>Loading</button>
${credit}
</main></div>
<script src="${CDN}dist/${v}.js" crossorigin="anonymous" onerror="backup(this, '../dist/${v}.js')"></script>
</body></html>
`
const X = 'https://cdn.jsdelivr.net/npm/@8thwall/engine-binary@1.0.0/dist/'
fs.writeFileSync('8thwall/index.html', page('8thwall', {
  head: `<!-- This product includes the XR Engine software developed by Niantic Spatial, Inc.
Copyright © 2026 Niantic Spatial, Inc. All rights reserved.
License (including disclaimer of warranties): https://github.com/8thwall/engine/blob/main/LICENSE -->
<script src="${X}xr.js" async crossorigin="anonymous" data-preload-chunks="slam" onerror="backup(this, '../vendor/8thwall/xr.js')"></script>
<link rel="modulepreload" href="${X}xr-slam.js">
`,
  stage: '<canvas id="camerafeed"></canvas>',
  credit: '<p class="credit">Uses XR Engine, © 2026 Niantic Spatial, Inc. <a href="https://github.com/8thwall/engine/blob/main/LICENSE" target="_blank" rel="noopener">Licence and warranty disclaimer</a></p>',
}))
fs.writeFileSync('mindar/index.html', page('mindar', {stage: '<div id="stage"></div>'}))
const home = fs.readFileSync('index.html', 'utf8')
fs.writeFileSync('index.html', home
  .replace(/<link rel="stylesheet" href="[^"]*shared\/ar.css">/, `<link rel="stylesheet" href="${CDN}shared/ar.css">`)
  .replace(/src="[^"]*assets\/art.png"/, `src="${CDN}assets/art.png"`)
  .replace(/src="[^"]*vendor\/qrcode.js"/, `src="${CDN}vendor/qrcode.js"`))
