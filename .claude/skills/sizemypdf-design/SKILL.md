---
name: sizemypdf-design
description: The SizeMyPDF look (Riso option, built with the Hallmark skill) and the rules for changing any page, style or tool UI on this site. Use before editing css/style.css, build.js page templates, index.html, icons or the og image, and when reviewing a design change.
---

# SizeMyPDF design: Riso (Hallmark)

## The idea

A two-colour risograph print run, for a site about paper. Built with the
Hallmark skill (Nutlope/hallmark, by Together AI) as a restyle in its Riso
theme: bright uncoated stock, a blue drum that sets every word, rule and icon,
a pink drum for every fill, and purple only where pink prints over blue.
Albert Sans 800 for heads and controls, Literata for reading.

## Tokens (css/style.css, :root)

- Stock `--bg #f8f5ed`; the pink drum's light screen `--screen #fee1ea`
  (under any text) and half screen `--screen-2 #ffaccd` (hover and drag only).
- Blue drum `--ink #1a3c9f` for all text and rules, `--muted #4360a4` for
  secondary text, hairlines `--line #bfceec`, firm rules `--line-strong` at
  `--rule` (1.5px).
- Pink drum `--accent #fe419d`, always with `--on-accent #061b64` text.
  Pink is a fill, never text on the stock.
- `--blend: multiply` makes the purple where pink lands on blue; the dark
  scheme sets it to normal and puts pink behind the type instead.
- Dark scheme: the blue drum printed solid with words knocked out to the
  stock. Rendered PDF pages, thumbnails and the signature pad stay white.
- Type: Albert Sans 800 (`--display`) for heads, buttons, chips and figures;
  Literata (`--sans`) for body, labels and nav. Both self-hosted in /fonts.
  Hallmark's theme names Cabinet Grotesk; it is on Fontshare, which the CSP
  can't load, so Albert Sans stands in.

## Signature elements

- One misregistered word a page: the logo's "My", a pink copy 2px down and
  right of the blue. Never a second one.
- Section heads sit on a pink disc that overprints the first letters.
- The tool is a job sheet on the light pink screen with a blue rule frame.
- The result's size is a two-ink figure: a pink block overprints part of it.
- The footer is the one solid blue band, words knocked out to the stock, grain.
- No black, no grey, no shadows, 2px corners.

## Hallmark floor (keep it)

- Every colour and font through a token in :root. No `transition: all`.
- `overflow-x: clip` on html and body. Instant `:focus-visible` everywhere.
- No eyebrows and no labels in tracked capitals; labels are Literata,
  sentence case.
- Every animation sits inside `prefers-reduced-motion: no-preference`.

## Motion

Riso keeps still apart from one reveal: the pink "My" settles into register
on load. The rest only answers what you do, in VectorLab's tokens: the hero
feeds in, section discs roll into place as they scroll in (where supported),
a press lands 1px down and right, a light passes over the progress bar while
work runs, and the result's pink block rolls into register.

## Things this design does not do

- No black or grey ink, no gradients, no shadows, no rounded cards.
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
