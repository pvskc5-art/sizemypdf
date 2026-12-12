---
name: sizemypdf-design
description: The SizeMyPDF look (Editorial option) and the rules for changing any page, style or tool UI on this site. Use before editing css/style.css, build.js page templates, index.html, icons or the og image, and when reviewing a design change.
---

# SizeMyPDF design: Editorial

## The idea

A well-set magazine page. Visitors arrive from search with a hard upload
limit and often read the explainer before they trust the tool, so the site is
typeset for reading: a serif masthead and headlines, a calm sans for the
tools, newsprint paper, ink rules, and one deep green for the action.
Built from UI UX Pro Max's "Editorial Grid / Magazine" style and Impeccable's
typesetting guidance.

## Tokens (css/style.css, :root)

- Paper `--bg #f3eee4`, panel `--surface #fbf8f2`, inset `--sunk #ebe4d6`.
- Ink `--ink #1c1a17`, secondary `--muted #5a5348`, decorative only `--faint`.
- Action `--accent #1e5b43` (deep green; hover `--accent-ink`). Primary
  buttons, links, the chosen size, drop caps and contents numerals. Nothing else.
- Dark scheme: the same names under `prefers-color-scheme: dark`. Rendered PDF
  pages, thumbnails and the signature pad stay white in both schemes.
- Type: Fraunces (variable, opsz) for the masthead, headlines, questions and
  big result numbers; Instrument Sans for body and every control. Both are
  self-hosted in /fonts.

## Signature elements

- Double rule under the masthead and above the footer; a heavy ink rule on
  top of the tool panel. Corners are square.
- On screens 960px and wider, `main` is a two-column grid: section heads
  (`main > h2`) hang in a 200px left column beside their first paragraph,
  and the privacy line sits in that column beside the tool like a sidenote.
- Drop cap on the first paragraph after the first section head.
- The tool directory is a numbered contents list (CSS counter), not icons.

## Motion

Jakub Krehel's approach from the vendored design-motion-principles skill:
elements arrive by sharpening out of a 6px blur with a 10px rise (0.6s,
`--ease-out`), the masthead rule draws in, sections settle as they scroll
into view (scroll-driven, only where supported), the result is revealed top
down, and a light passes along the progress bar while work runs.

## Things this design does not do

- No emoji as icons, no gradient text, no glass, no hard offset shadows,
  no rounded cards, no second accent colour.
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
