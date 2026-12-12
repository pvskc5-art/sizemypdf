---
name: sizemypdf-design
description: The SizeMyPDF look (Bold option) and the rules for changing any page, style or tool UI on this site. Use before editing css/style.css, build.js page templates, index.html, icons or the og image, and when reviewing a design change.
---

# SizeMyPDF design: Bold

## The idea

Neubrutalism with manners. A PDF tool is a chore, so the site makes the chore
feel friendly and physical: thick ink outlines, hard offset shadows that press
flat when you click, flat saturated colour on warm cream, and Bricolage
Grotesque, a grotesque with some character. Built from UI UX Pro Max's
"Neubrutalism" style, with Anthropic frontend-design's push for a committed
direction and Emil Kowalski's rules for how controls should feel.

## Tokens (css/style.css, :root)

- Paper `--bg #fdf3dc`, surfaces `--surface #fffdf7`, inset `--sunk #fbeac0`.
- Ink `--ink #111`; every border is `--bd` (ink) at `--b` (2.5px);
  every shadow is a hard offset in `--hard` with no blur.
- Action `--accent #ffd23f` (yellow) with ink text. Tool tiles cycle through
  `--pink`, `--blue`, `--mint`, `--orange`; `--lilac` is for notes.
  Pastels always carry ink (#111) text, never white.
- Dark scheme: the same names under `prefers-color-scheme: dark`; borders turn
  cream, shadows stay black. Rendered PDF pages, thumbnails and the signature
  pad stay white in both schemes.
- Type: Bricolage Grotesque (variable, opsz) for everything, self-hosted in
  /fonts. Headlines 800 with tight tracking, body 400.

## Signature elements

- Buttons and chips lift 2px on hover (shadow grows) and press flat into
  their shadow on click (`translate(4px,4px)`, shadow 0).
- The privacy line is a mint sticker, slightly rotated.
- The tool is one chunky card with an 8px offset shadow; the drop zone turns
  yellow when a file is dragged over it and mint once a file is chosen.
- The progress bar is a fat pill with moving pink and yellow stripes.
- The tool directory is a grid of tiles, each icon on its own colour.

## Motion

From the vendored design-motion-principles skill (Kyle Zantos), weighted
toward Jhey Tompkins's playful lens for moments that may be fun (arriving,
a finished file: the result pops in with a small overshoot, the sticker drops
on), and Emil Kowalski's restraint for every control (presses are 140ms,
no bounce). Everything sits inside `prefers-reduced-motion: no-preference`.

## Things this design does not do

- No blurred shadows, no gradients, no glass, no thin grey borders.
- No white text on yellow or pastel.
- No web fonts from another host: the Content-Security-Policy (a Cloudflare
  rule, not in this repo) only allows fonts from 'self'.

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
- Motion: every animation sits inside `@media (prefers-reduced-motion:no-preference)`,
  and animates transform, opacity, filter or clip-path, never layout. The tools never wait on an
  animation.
- favicon.svg is the source mark. The PNG icons, favicon.ico and og-image.png
  were rendered from it with headless Chromium; re-render them if the mark
  changes.
