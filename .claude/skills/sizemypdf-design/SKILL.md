---
name: sizemypdf-design
description: The SizeMyPDF look and the rules for changing any page, style or tool UI on this site. Use before editing css/style.css, build.js page templates, index.html, icons or the og image, and when reviewing a design change.
---

# SizeMyPDF design

## The idea

A measuring instrument on warm paper. People come here with a hard number
(an upload limit) and leave with a file under it, so the page should feel
exact and calm: ink for what you read, one signal colour for what you press
and the value you chose, and a ruler scale where the site measures something.
It is a tool site first. Restraint beats decoration; every page must still
work as a long read for search visitors.

## Tokens (css/style.css, :root)

- Paper `--bg #f5f2ea`, panel `--surface #fffdf8`, inset `--sunk #eeeadf`.
- Ink `--ink #1b1914`, secondary `--muted #5d5749`, decorative only `--faint`.
- Lines `--line`, `--line-strong`.
- Signal `--accent #c2380f` (hover `--accent-ink`). Use it for primary
  buttons, links and focus. Nothing else gets it.
- Status: `--ok`, `--warn`, `--danger`, each with a `-tint` background.
- Dark scheme: the same names under `prefers-color-scheme: dark`. Never write
  a raw colour in a rule; add a token if you need one. Rendered PDF pages,
  thumbnails and the signature pad stay white in both schemes (they are paper).
- Type: Schibsted Grotesk (variable, self-hosted in /fonts) for everything;
  IBM Plex Mono 500 only for measurements: sizes in KB, page numbers, preset
  chips, number inputs. Mono is for data, never decoration.
- Motion: `--ease-out` for anything entering or responding, 140–320ms.
  Buttons press to `scale(.97)` on :active. Animate named properties, never
  `all`. Everything is cancelled by the reduced-motion rule.

## Signature elements

- The ruler: `--ticks` / `--ticks-major` gradients. It appears on the top edge
  of the `.tool` panel, inside the progress `.bar` and above the footer. Do not
  add it anywhere else; it stops meaning anything.
- The selected size preset is set in ink (`.preset.on`), like a dial.
- Tool directory (`.grid`) is a two-column list of rows, each with a Lucide
  icon picked by link target in the icons block. A new tool page needs a line
  there, otherwise it shows the default document icon.

## Things this site does not do

- No emoji as icons (the privacy badge lock is a CSS mask).
- No eyebrow/kicker labels above headings, no gradient text, no glass, no
  coloured side stripe on a rounded box, no hard offset shadows.
- No cards inside cards, no same-size icon card walls as page structure.
- No web fonts from another host: the site's Content-Security-Policy
  (a Cloudflare rule, not in this repo) only allows fonts from 'self'.
- No new colours outside the tokens, no second accent.

## How to change things safely

1. Edit `build.js` for every generated page (header, footer, head, tool
   markup, content). Edit `index.html` by hand: it is the one hand-written
   page, and its header/footer must match build.js.
2. The compressor tool block in index.html is lifted by build.js by exact
   lines: it starts at a line that is exactly `  <div class="tool">` and ends
   at the first line that is exactly `  </div>`. Keep that indentation, and
   keep the ids target, file, go, mode, result, status and class "preset".
3. Class names and ids used by js/*.js are an API. Restyle them, never rename.
4. Run `node build.js` before committing. It rewrites every page, stamps
   `?v=` cache hashes, regenerates sw.js and sitemap.xml, and fails if a page
   is not linked from the homepage.
5. Files that must not be published go in `.assetsignore`.
6. Check at 375px and 1280px, light and dark, with a real PDF loaded in at
   least the compressor, merge, split, crop and sign tools. Body text must
   keep 4.5:1 contrast against its background.

## Icons and images

- Icons are Lucide (ISC), embedded as data URIs in css/style.css.
- favicon.svg is the source mark. The PNG icons, favicon.ico and og-image.png
  were rendered from it with headless Chromium; re-render them if the mark
  changes.
