---
name: sizemypdf-design
description: The SizeMyPDF look (Target line option) and the rules for changing any page, style or tool UI on this site. Use before editing css/style.css, js/motion.js, build.js page templates, index.html, icons or the og image, and when reviewing a design change.
---

# SizeMyPDF design: Target line

## The idea

The site does one thing: it makes a PDF fit under a size limit. So the
design's one picture is a dashed target line, and a file that shrinks until
it fits under it. Everything else was picked area by area from a study of
13 PDF sites and our six earlier options: one card that is the drop target,
a short heavy headline, numbers in mono, one strong accent on warm paper,
a near-black dark scheme, one-colour icon tiles and a big "percent saved"
result.

## Tokens (css/style.css, :root)

- Paper `--bg #f4f1ea`, cards `--surface`, insets `--sunk`; dark scheme
  `--bg #0e0f11`.
- Text `--ink`, secondary `--muted`, decorative only `--faint`.
- One accent, `--accent` (vermilion #cf3f0c light, #ff7a45 dark). It marks
  what you press, the target line and the saving badge. Success is `--ok`.
- Type: Instrument Sans (OFL) for words, Geist Mono (OFL) for every number,
  size, label and status line. Both self-hosted in /fonts.
- Rendered PDF pages, thumbnails and the signature pad stay white: they are
  paper.

## Signature elements

- Homepage hero: copy on the left, the target-line picture on the right
  (an inline SVG in index.html). Hidden below 760px so the tool stays high.
- Trust chips under the lede; the lock line inside the drop zone.
- Sticky header that gains a hairline once you scroll (CSS scroll timeline).
- On phones the nav becomes a tab bar at the bottom with icons.
- Tool directory as cards with tinted one-colour icon tiles.

## Motion (js/motion.js and the @keyframes in the stylesheet)

- js/motion.js is presentation only. It never touches processing: it reads
  the progress bar's aria-valuenow, the result text and the target field,
  and adds decoration marked aria-hidden. If it fails to parse anything it
  does nothing. Remove the script and every tool still works.
- Hero loop: a page drops in, shrinks under the line, a "−91%" pill pops.
  7 seconds, with a pause button (WCAG 2.2.2).
- While compressing: a sheen on the bar and a small page that shrinks with
  the real progress.
- Result: the percent counts up and two bars grow, with the target as a
  dashed marker.
- Everything is inside prefers-reduced-motion:no-preference. With reduced
  motion the hero shows its last frame and the result appears at once.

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
