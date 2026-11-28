// Point download buttons straight at the installer files of the newest release,
// so visitors download without going through GitHub's release page.
// Stable releases win; until one exists, the newest prerelease is used.
// Without JavaScript, or if GitHub can't be reached, the buttons keep
// linking to the releases page.
(() => {
  const api = "https://api.github.com/repos/wieli99/Leather-Pattern-Studio/releases?per_page=20";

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
    .then((releases) => {
      const published = releases.filter((r) => !r.draft && r.assets?.length);
      const release = published.find((r) => !r.prerelease) ?? published[0];
      if (!release) return;
      for (const link of document.querySelectorAll("[data-asset]")) {
        const asset = release.assets.find((a) => a.name.endsWith(link.dataset.asset));
        if (asset) link.href = asset.browser_download_url;
      }
      const version = document.querySelector("[data-release-version]");
      if (version && release.tag_name) {
        const number = release.tag_name.replace(/^v/, "");
        version.textContent = release.prerelease
          ? `Latest version: ${number} (pre-release)`
          : `Latest version: ${number}`;
        version.hidden = false;
      }
    })
    .catch(() => {});
})();
