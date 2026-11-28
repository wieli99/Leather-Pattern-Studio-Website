# Leather Pattern Studio website

The project website for [Leather Pattern Studio](https://github.com/wieli99/Leather-Pattern-Studio): a static page with features, screenshots and desktop downloads. The editor itself is served from <https://leather.wieli.at> and is developed in the main repository.

Plain HTML and CSS, no build step and no backend.

| File | Purpose |
| --- | --- |
| `index.html` | The page |
| `style.css` | Styles, following the editor's dark and light themes |
| `downloads.js` | Points download buttons directly at the installer files of the newest GitHub release, so they download without visiting GitHub. Without it, buttons link to the releases page. |
| `images/` | Icon and screenshots |
| `tools/screenshots/` | Example projects and the script that captures the screenshots |
| `_headers` | Security and cache headers for Cloudflare Pages |

## Preview locally

Open `index.html` directly, or serve the folder:

```bash
podman run --rm -p 8080:80 -v "$PWD:/usr/share/nginx/html:ro,Z" docker.io/library/nginx:alpine
```

Then visit <http://127.0.0.1:8080>.

## Deployment

Cloudflare Pages deploys `main` straight from this repository: no build command, output directory `/`. Every push to `main` publishes, and pull requests get preview URLs.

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
