// Point download buttons straight at the installer files of the newest release,
// so visitors download without going through GitHub's release page.
// Stable releases win; until one exists, the newest prerelease is used.
// The same release fills in the version and the hero's "Updated ... ago" line.
// Without JavaScript, or if GitHub can't be reached, the buttons keep
// linking to the releases page and the release lines stay hidden.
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

  // "today", "yesterday", "12 days ago"; months once days get unwieldy.
  const ago = (date) => {
    const days = Math.floor((Date.now() - date.getTime()) / 86400000);
    const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
    return days < 60 ? relative.format(-Math.max(0, days), "day") : relative.format(-Math.round(days / 30.44), "month");
  };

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
      const updated = document.querySelector("[data-release-updated]");
      const date = new Date(release.published_at);
      if (updated && !isNaN(date)) {
        const time = document.createElement("time");
        time.dateTime = release.published_at;
        time.title = date.toLocaleDateString("en-GB", { dateStyle: "long" });
        time.textContent = ago(date);
        const notes = document.createElement("a");
        notes.href = release.html_url;
        notes.textContent = "What's new";
        const number = document.createElement("span");
        number.className = "version-number";
        number.textContent = release.tag_name.replace(/^v/, "");
        const text = document.createElement("span");
        text.append("Updated ", time, " · version ", number, " · ", notes);
        updated.replaceChildren(text);
        updated.hidden = false;
      }
    })
    .catch(() => {});
})();
