# Leather Pattern Studio website

The project website for [Leather Pattern Studio](https://github.com/wieli99/Leather-Pattern-Studio): a static page with features, screenshots and desktop downloads. The site is served at <https://leather-pattern.at>; the editor itself is served from <https://studio.leather-pattern.at> and is developed in the main repository.

Plain HTML and CSS, no build step and no backend.

| File | Purpose |
| --- | --- |
| `public/index.html` | The page |
| `public/style.css` | Styles, following the editor's dark and light themes |
| `public/downloads.js` | Points download buttons directly at the installer files of the newest GitHub release, so they download without visiting GitHub, and fills in that release's version and the hero's "Updated … ago" line (publication date, with a link to the release notes). Without it, buttons link to the releases page and both release lines stay hidden. |
| `public/images/` | Icon and screenshots |
| `tools/screenshots/` | Example projects and the script that captures the screenshots |
| `public/_headers` | Security and cache headers, applied by Cloudflare |
| `wrangler.jsonc` | Cloudflare Worker configuration: serves `public/` as static assets |

## Preview locally

Serve the `public/` folder (opening `index.html` directly can fail in sandboxed browsers such as Flatpak Firefox):

```bash
python3 -m http.server 8080 --bind 127.0.0.1 --directory public
```

or with Podman:

```bash
podman run --rm -p 8080:80 -v "$PWD/public:/usr/share/nginx/html:ro,Z" docker.io/library/nginx:alpine
```

Then visit <http://127.0.0.1:8080>.

## Deployment

A Cloudflare Worker (`leather-pattern-website`, Workers Builds connected to this repository) deploys `main` with `npx wrangler deploy`: no build command, and only `public/` is uploaded. Every push to `main` publishes. The Worker name in the Cloudflare dashboard must match `name` in `wrangler.jsonc`.

## Updating

- **New release:** recapture the screenshots (below) and review the text. The download buttons need no change: `downloads.js` asks the GitHub API for the newest published stable release, or the newest pre-release while no stable one exists, and links each button to its file. Drafts are ignored.
- **Screenshots:** regenerate them when the UI changes noticeably. Start the editor (`tools/dev/run.sh dev` in the main repository), then run:

  ```bash
  NODE_PATH=<main repository checkout>/node_modules node tools/screenshots/capture.cjs http://127.0.0.1:5174/
  ```

  It uses Playwright from the main repository's dependencies. Set `CHROMIUM` to a browser executable if Playwright's own browser isn't installed, and `ONLY=hero-card-holder,...` to capture a subset. The example projects (card holder, snap pouch, knife sheath, watch strap) are defined in `tools/screenshots/projects.cjs`.
- **Release asset names:** buttons match files by suffix (`_x64-setup.exe`, `x86_64.flatpak`, ...). Update the `data-asset` attributes if the desktop packaging changes its naming.

## License

GPL-3.0, like the application.
