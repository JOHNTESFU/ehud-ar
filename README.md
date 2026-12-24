# EHUD AR artwork

Scan a QR code, point the phone at the artwork, and the artwork plays in place.

- `index.html`: the AR Page, a gallery of every mural
- `murals/NAME/`: one page per mural with its picture and QR code
- `8thwall/`: 8th Wall version (follows the room and the picture)
- `map/`: Map wall, with three videos. Its files are in `works/map/`
- `person/`: Person on the wall. Its files are in `works/person/`
- `wall/`: the Teamwork wall. Its video, photo and settings are in `works/wall/`
- `mindar/`: MindAR version (follows the picture only)
- `assets/art.mp4`: the animation. `assets/art.png`: the image that is recognised

## Put it online with GitHub Pages
1. On github.com, create a new **public** repository, for example `ehud-ar`.
2. Choose **uploading an existing file**, then drag in everything inside this folder (not the folder itself). Commit.
3. Open **Settings > Pages**. Under Branch choose `main` and `/ (root)`, then Save.
4. After a minute or two, open `https://YOUR-NAME.github.io/ehud-ar/` on a computer.
5. Choose a mural, scan its code with your phone, and download the QR code from its page.

Do not rename the repository or your account after printing: the QR code would stop working.

## If the 8th Wall picture drifts
Try the same link with `?imageonly` on the end: `.../8thwall/?imageonly`. This turns room tracking off.

## Printing
Use your original high-resolution artwork with exactly the same crop as `assets/art.png` (smooth original) or `assets/art.jpg` (painted-wall look). Both are recognised.
Use matte paper or anti-reflective glass, and put the QR code beside the frame.

## How it loads fast
GitHub Pages can be very slow in some countries. The pages here are tiny, and everything heavy comes from the
jsDelivr CDN, which mirrors this public repository at a fixed commit. If the CDN is unreachable, the copies here are used.
Because the commit is fixed, **changing a file is not enough**: follow the steps below.

## Changing the animation or code
1. Replace `assets/art.mp4` (about 4 MB) and `assets/art-lite.mp4` (about 2 MB, used on modest phones and slow
   connections). The first frame must match the print. A different artwork also needs new target files:
   `mindar/art.mind` and `8thwall/image-targets/`.
2. Run `./build.sh`, then commit and push.
3. Run `./build.sh pages`, then commit and push again. This points the pages at the new files.

Add `?lite` or `?full` to the link to force one version of the video.

## Several videos for one mural
List them in the mural's `work.json`, for example `"videos": ["art", "second", "third"]`, and put `NAME.mp4` and
`NAME-lite.mp4` for each one in its folder (for the EHUD artwork: `works/ehud.json` and `assets/`). Each scan plays one
at random, and never the same one twice in a row on the same phone. Add `?video=2` to the AR link to test a particular one.
Every video must start on the picture of the mural.

## Tracking
`shared/steady.js` combines the readings and removes shake. A mural can be recognised by up to four parts at once:
list them as `targets` in its `work.json` (see `works/person/work.json`). Use this for flat designs with little detail.

## Licences
MindAR and three.js: MIT. 8th Wall XR Engine: (c) 2026 Niantic Spatial, Inc., limited-use licence in
`vendor/8thwall/LICENSE`. Keep the credit on the start screen. The licence does not allow use in a paid product
whose value comes entirely or substantially from the engine. Read it before selling AR work built on it.
