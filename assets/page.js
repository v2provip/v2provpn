// Theme, tabs and the details of the latest release. Without this file the page still works.
(() => {
  const root = document.documentElement, light = matchMedia("(prefers-color-scheme: light)");
  const theme = () => root.dataset.theme || (light.matches ? "light" : "dark");
  function show() {
    const now = theme();
    // Screenshots follow the theme of the page, not only the one of the system.
    document.querySelectorAll("picture source").forEach(s => { s.media = now === "light" ? "all" : "not all"; });
    document.querySelector("meta[name=theme-color]").content = getComputedStyle(root).getPropertyValue("--background").trim();
    document.dispatchEvent(new Event("theme"));
  }
  document.getElementById("theme").addEventListener("click", () => {
    root.dataset.theme = theme() === "light" ? "dark" : "light";
    try { localStorage.setItem("theme", root.dataset.theme); } catch { }
    show();
  });
  light.addEventListener("change", show);
  show();

  const tabs = [...document.querySelectorAll("[role=tab]")];
  function select(tab, focus) {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute("aria-selected", on);
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
    }
    if (focus) tab.focus();
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => select(tab));
    tab.addEventListener("keydown", e => {
      const next = root.dir === "rtl" ? "ArrowLeft" : "ArrowRight", previous = root.dir === "rtl" ? "ArrowRight" : "ArrowLeft";
      const to = { [next]: i + 1, [previous]: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); select(tabs[(to + tabs.length) % tabs.length], true); }
    });
  });
  document.querySelector(".inside").classList.add("live");
  select(tabs[0]);

  // The links always lead to the latest release; version, date and size come from GitHub when it answers.
  const line = document.getElementById("release"), buttons = [...document.querySelectorAll("[data-file]")], fa = root.lang === "fa";
  const match = { arm: /arm64.*\.apk$/i, all: /universal.*\.apk$/i };
  function published(release) {
    const found = {};
    for (const [key, name] of Object.entries(match)) found[key] = release?.assets.find(a => name.test(a.name) && !/debug/i.test(a.name));
    if (!found.arm && !found.all) {
      document.getElementById("none").hidden = false;
      line.parentElement.hidden = true;
    }
    for (const b of buttons) {
      const file = found[b.dataset.file];
      if (!file) { b.removeAttribute("href"); b.setAttribute("aria-disabled", "true"); b.setAttribute("role", "link"); continue; }
      b.href = file.url;
      document.querySelector(`[data-size=${b.dataset.file}]`).textContent = line.dataset.mb.replace("{n}", Math.round(file.size / 1048576).toLocaleString(fa ? "fa-IR" : "en"));
    }
    if (!found.arm && !found.all) return;
    const date = new Date(release.date).toLocaleDateString(fa ? "fa-IR" : "en", { year: "numeric", month: "long", day: "numeric" });
    const [before, after] = line.dataset.version.replace("{d}", date).split("{v}");
    const number = document.createElement("bdi");
    number.lang = "en"; number.textContent = release.tag.replace(/^v/i, "");
    line.replaceChildren(before, number, after);
  }
  (async () => {
    const key = "release", hour = 36e5;
    try {
      const kept = JSON.parse(sessionStorage.getItem(key));
      if (kept && Date.now() - kept.at < hour) return published(kept.release);
    } catch { }
    let release;
    try {
      const r = await fetch("https://api.github.com/repos/v2provip/v2provpn/releases/latest", { headers: { Accept: "application/vnd.github+json" } });
      if (r.status === 404) return published(null);
      if (!r.ok) return;
      const j = await r.json();
      release = { tag: j.tag_name, date: j.published_at, assets: j.assets.map(a => ({ name: a.name, size: a.size, url: a.browser_download_url })) };
    } catch { return; }
    try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), release })); } catch { }
    published(release);
  })();
})();
