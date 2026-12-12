---
name: sizemypdf-design
description: The SizeMyPDF look (Swiss grid option) and the rules for changing any page, style or tool UI on this site. Use before editing css/style.css, build.js page templates, index.html, icons or the og image, and when reviewing a design change.
---

# SizeMyPDF design: Swiss grid

## The idea

International-style typography for a tool that deals in exact numbers:
a 12-column grid, big condensed uppercase headlines, 2px black rules, square
corners and one signal yellow for what is selected or working. Built from
UI UX Pro Max's "Swiss Modernism 2.0" style, checked against the Taste skill
and Vercel's web-design-guidelines.

## Tokens (css/style.css, :root)

- Paper `--bg #f4f4f1`, module `--surface #fff`, inset `--sunk`.
- Ink `--ink #0e0e0e` for text, rules and primary buttons; `--muted` for
  secondary text only.
- Signal `--signal #ffd400`, always with ink text (`--on-signal`). It marks
  the chosen size, hover fills, progress, the module corner square and the
  logo square. In dark mode the primary button becomes the signal.
- Type: Archivo (variable width; condensed at `font-stretch:78%` for
  headlines) and JetBrains Mono 500 for labels, measurements, nav and the
  footer. Both self-hosted in /fonts.
- Motion tokens: `--m-100/150/200/300`, `--ease-out` to enter.

## Signature elements

- At 1000px and wider `main` is a 12-column grid. Prose spans 8 columns;
  headings, the directory and tools span 12. On compressor pages (a `.tool`
  containing `.sizepick`) the headline takes columns 1 to 6 and the tool sits
  beside it in columns 7 to 12.
- Section heads are numbered with a mono counter above a 2px rule.
- The tool directory is a grid of ruled cells that fill with yellow on hover.
- The footer is an inverted ink block under a yellow band.

## Motion

VectorLab motion rules: only the four duration tokens, ease-out, no bounce,
transform and opacity only, a 30ms stagger on the hero. Loops only while
work happens (marching progress segments, moving hatch while a file is
dragged over the drop zone).

## Things this design does not do

- No rounded corners, no shadows, no gradients other than the hatch and
  progress segments, no second accent, no emoji icons.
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
