# Leather Pattern Studio website

The project website for [Leather Pattern Studio](https://github.com/wieli99/Leather-Pattern-Studio): a static page with features, screenshots and desktop downloads. The editor itself is served from <https://leather.wieli.at> and is developed in the main repository.

Plain HTML and CSS, no build step and no backend.

| File | Purpose |
| --- | --- |
| `index.html` | The page |
| `style.css` | Styles, following the editor's dark and light themes |
| `downloads.js` | Points download buttons at the latest stable GitHub release's files. Without it, buttons link to the releases page. |
| `images/` | Icon and screenshots copied from the main repository's `public/manual/images/` |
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

- **New release:** nothing to do. `downloads.js` reads the latest stable release from the GitHub API. Prereleases are skipped, so until a stable version is out the buttons link to the releases page.
- **Screenshots:** copy updated images from the main repository's `public/manual/images/` when the UI changes noticeably.
- **Release asset names:** buttons match files by suffix (`_x64-setup.exe`, `x86_64.flatpak`, ...). Update the `data-asset` attributes if the desktop packaging changes its naming.

## License

GPL-3.0, like the application.
