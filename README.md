# EHUD AR artwork

Scan a QR code, point the phone at the artwork, and the artwork plays in place.

- `index.html`: test page with a QR code for each version
- `8thwall/`: 8th Wall version (follows the room and the picture)
- `mindar/`: MindAR version (follows the picture only)
- `assets/art.mp4`: the animation. `assets/art.png`: the image that is recognised

## Put it online with GitHub Pages
1. On github.com, create a new **public** repository, for example `ehud-ar`.
2. Choose **uploading an existing file**, then drag in everything inside this folder (not the folder itself). Commit.
3. Open **Settings > Pages**. Under Branch choose `main` and `/ (root)`, then Save.
4. After a minute or two, open `https://YOUR-NAME.github.io/ehud-ar/` on a computer.
5. Scan each code with your phone and compare. Download the QR code you prefer from that page.

Do not rename the repository or your account after printing: the QR code would stop working.

## If the 8th Wall picture drifts
Try the same link with `?imageonly` on the end: `.../8thwall/?imageonly`. This turns room tracking off.

## Printing
Use your original high-resolution artwork with exactly the same crop as `assets/art.png`.
Use matte paper or anti-reflective glass, and put the QR code beside the frame.

## Changing the animation
Replace `assets/art.mp4` (about 2 MB) and `assets/art-lite.mp4` (about 1 MB, used on modest phones and slow
connections). The first frame must match the print. Add `?lite` or `?full` to the link to force one version. A different artwork also needs
new target files: `mindar/art.mind` and `8thwall/image-targets/`.

## Licences
MindAR and three.js: MIT. 8th Wall XR Engine: (c) 2026 Niantic Spatial, Inc., limited-use licence in
`vendor/8thwall/LICENSE`. Keep the credit on the start screen. The licence does not allow use in a paid product
whose value comes entirely or substantially from the engine. Read it before selling AR work built on it.
