# SizeMyPDF

Static site (plain HTML, CSS and ES5 JavaScript, no framework) served by
Cloudflare Workers static assets. Pushing to `main` deploys automatically, so
work on a branch and open a pull request.

- `build.js` generates every page except `index.html`. Run `node build.js`
  after any change and commit what it writes.
- `node serve.js` previews the site locally on port 4321.
- All PDF work happens in the visitor's browser. Never add a step that sends
  a file to a server.
- Design and page-editing rules: `.claude/skills/sizemypdf-design/SKILL.md`.
  Read it before touching css/style.css, build.js templates or index.html.
- Design skills: `.claude/settings.json` offers VectorLab UX skills (motion, transitions, loaders, reduced motion, viewports), Emil Kowalski's design engineering skill and Anthropic frontend-design (Claude Code asks before installing them). `design-motion-principles` (Kyle Zantos, MIT) and `web-design-guidelines` (Vercel, MIT) are vendored under .claude/skills.
- `.assetsignore` lists files that must not be published; add new non-public
  files there.
