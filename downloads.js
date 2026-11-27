// Point download buttons at the latest stable release's files.
// Without JavaScript, or if GitHub can't be reached, the buttons keep
// linking to the releases page.
(() => {
  const api = "https://api.github.com/repos/wieli99/Leather-Pattern-Studio/releases/latest";

  const platform = (() => {
    const ua = navigator.userAgent;
    if (/Windows/i.test(ua)) return "windows";
    if (/Macintosh|Mac OS X/i.test(ua) && !/iPhone|iPad/i.test(ua)) return "mac";
    if (/Linux/i.test(ua) && !/Android/i.test(ua)) return "linux";
    return null;
  })();
  if (platform) {
    document.querySelector(`[data-platform="${platform}"]`)?.classList.add("current");
  }

  fetch(api, { headers: { Accept: "application/vnd.github+json" } })
    .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
    .then((release) => {
      const assets = release.assets ?? [];
      for (const link of document.querySelectorAll("[data-asset]")) {
        const asset = assets.find((a) => a.name.endsWith(link.dataset.asset));
        if (asset) link.href = asset.browser_download_url;
      }
      const version = document.querySelector("[data-release-version]");
      if (version && release.tag_name) {
        version.textContent = `Latest version: ${release.tag_name.replace(/^v/, "")}`;
        version.hidden = false;
      }
    })
    .catch(() => {});
})();
