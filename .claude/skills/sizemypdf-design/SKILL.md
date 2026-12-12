---
name: sizemypdf-design
description: The SizeMyPDF look (Night option) and the rules for changing any page, style or tool UI on this site. Use before editing css/style.css, build.js page templates, index.html, icons or the og image, and when reviewing a design change.
---

# SizeMyPDF design: Night

## The idea

A dark instrument panel. Near-black surfaces are separated by hairline
borders and a faint top highlight rather than shadows, and one phosphor-mint
signal marks what you press and what is working. The site is dark in both
colour schemes. Built from UI UX Pro Max's "Dark Mode (OLED)" style, with
VectorLab's motion, loader and reduced-motion rules and Emil Kowalski's
guidance on how controls should feel.

## Tokens (css/style.css, :root)

- Background `--bg #0b0c0f`, panels `--surface`, raised controls `--raised`,
  insets `--sunk`.
- Text `--ink #eceef1`, secondary `--muted #9aa2ad`, decorative `--faint`.
- Signal `--accent #5ef0be` with `--on-accent` text; `--glow` for the selected
  size and hovered primary button. Nothing else glows.
- `--edge` is the 1px top highlight that lifts a panel.
- Type: Geist for words, Geist Mono for numbers, sizes, labels and status.
  Both self-hosted in /fonts.
- Rendered PDF pages, thumbnails, the crop and sign stages' canvases and the
  signature pad stay white: they are paper.

## Signature elements

- Centred hero (headline, lede, privacy pill), left-aligned reading below.
- Dot field and a soft mint light behind the top of the page.
- Nav in a segmented pill; tool panel with a mint hairline along its top edge.
- Tool directory as two-up tiles with an icon well that lights on hover.

## Motion

200 to 300ms, ease-out, a 30ms stagger on the hero. Light is the motion
language: things brighten as they respond, the drop zone's icon well breathes
while a file is dragged over it, and a glint runs along the progress bar
while work happens.

## Things this design does not do

- No light scheme, no glassmorphism (no backdrop blur), no gradient text,
  no second accent, no emoji icons.
- No web fonts from another host (the Content-Security-Policy only allows
  fonts from 'self').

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
