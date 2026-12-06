// Runs only for requests ending in .html (see run_worker_first in wrangler.jsonc).
// The asset layer serves /page for page.html; this answers /page.html with the same
// file and a 200, so the .html addresses in the sitemap and in Google stay canonical.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (path.endsWith('/index.html')) {
      url.pathname = path.slice(0, -'index.html'.length);
    } else if (path.endsWith('.html')) {
      url.pathname = path.slice(0, -'.html'.length);
    }
    const res = await env.ASSETS.fetch(new Request(url, request));
    // A redirect here means no file has exactly that name: answer with the site's 404 page
    // (a path that matches nothing goes to not_found_handling, which serves 404.html with 404).
    if (res.status >= 300 && res.status < 400) {
      return env.ASSETS.fetch(new Request(new URL('/__no_such_page__', url), request));
    }
    return res;
  },
};
