(() => {
  "use strict";
  const { createPond, AsciiMark } = window.AsciiKoi;
  const root = document.documentElement;
  const q = new URLSearchParams(location.search);
  const THEMES = ["pond", "black", "light"];
  const KEY = "ascii-koi-theme";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const store = {
    get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } },
    set(v) { try { localStorage.setItem(KEY, v); } catch (e) {  } }
  };

  const fixed = root.dataset.lock;
  const first = [q.get("theme"), fixed, store.get(), "pond"].find(v => THEMES.includes(v));
  root.dataset.theme = first;

  const pondCanvas = document.getElementById("pond");
  const box = document.getElementById("intro-box");
  const titleCanvas = document.getElementById("wordmark");
  const tagCanvas = document.getElementById("wordmark-tag");
  const srTitle = document.getElementById("sr-title");
  const dateCanvas = document.getElementById("intro-date");
  const ui = document.getElementById("ui");
  const bare = q.get("ui") === "0";
  if (bare) root.classList.add("bare");

  const cssVar = n => getComputedStyle(root).getPropertyValue(n).trim();
  const palette = () => ({
    water: cssVar("--pond"), ink: cssVar("--ink"), accent: cssVar("--accent"),
    koiLight: cssVar("--koi-light"), koiDark: cssVar("--koi-dark"),
    dark: cssVar("color-scheme").includes("dark")
  });

  const LOOK_KEY = "ascii-koi-look";
  const look0 = (() => { try { return JSON.parse(localStorage.getItem(LOOK_KEY)) || {}; } catch (e) { return {}; } })();
  const pick = (k, ok, d) => { const v = q.get(k) ?? look0[k]; return ok.includes(v) ? v : d; };
  const looks = {
    quality: pick("quality", ["auto", "low", "med", "high"], "auto"), style: pick("style", ["tile", "glyph"], "tile"),
    weather: pick("weather", ["auto", "none", "rain", "snow", "leaves", "blossom"], "auto"), sky: pick("sky", ["on", "off"], "on"),
    crisptext: pick("crisptext", ["on", "off"], "off"), lure: pick("lure", ["on", "off"], "on")
  };
  const saveLooks = () => { try { localStorage.setItem(LOOK_KEY, JSON.stringify(looks)); } catch (e) {  } };
  const pond = createPond({
    canvas: pondCanvas, palette, reduce,
    quality: looks.quality, style: looks.style, weather: looks.weather, sky: looks.sky !== "off",
    idleMs: q.get("fps") === "60" ? 0 : 33,
    dim: () => [box, document.getElementById("search"), document.getElementById("shortcuts")]
      .map(el => el && !el.hidden ? el.getBoundingClientRect() : null).filter(r => r && r.width && r.height)
  });
  pond.size(innerWidth, innerHeight);
  window.AsciiKoi.pond = pond;

  const own = q.get("title");
  const narrow = () => innerWidth < 720;
  const words = () => {
    const now = new Date();
    const date = now.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    if (own) return { title: own, tag: q.get("tag") || "", date };
    const time = now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
    return { title: time, tag: now.toLocaleDateString("en-GB", { weekday: "long" }), date };
  };
  let current = words();
  const serif = `"Noto Serif Display", "Iowan Old Style", Georgia, serif`;

  const look = { tint: pond.tint, light: pond.light, stir: pond.stir };
  const title = AsciiMark(titleCanvas, () => ({
    text: current.title, font: `700 ${narrow() ? 120 : own ? 170 : 230}px ${serif}`,
    cw: narrow() ? 4 : 7, ch: narrow() ? 5 : 9, maxW: Math.min(innerWidth * (narrow() ? 0.9 : 0.8), own ? 700 : 820), edge: true, glow: 1, bold: 0.012, base: looks.crisptext !== "on" ? 0 : 0.86
  }), look);

  const tag = AsciiMark(tagCanvas, () => ({
    text: current.tag || " ", font: `700 ${narrow() ? 68 : 90}px ${serif}`,
    cw: narrow() ? 4 : 5, ch: narrow() ? 5 : 6, maxW: Math.min(innerWidth * (narrow() ? 0.72 : 0.48), 460), tone: 1, edge: !narrow(), glow: 0.85, bold: 0.022, base: looks.crisptext !== "on" ? 0 : 0.92
  }), look);
  const dateMark = AsciiMark(dateCanvas, () => ({
    text: current.date || " ", font: `700 ${narrow() ? 32 : 40}px ${serif}`,
    cw: 3, ch: 4, maxW: Math.min(innerWidth * (narrow() ? 0.85 : 0.6), 560), tone: 1, edge: false, glow: 0.7, bold: 0.03, base: looks.crisptext !== "on" ? 0 : 0.96
  }), look);
  const clock = () => performance.now() / 1000;
  const buildWords = () => Promise.all([title.build(clock()), tag.build(clock() + 0.35), dateMark.build(clock() + 0.6)]);
  srTitle.textContent = own ? `${current.title} ${current.tag}` : "ASCII Koi";

  let lastWords = 0, lastMinute = new Date().getMinutes();
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) return;

    if (now - lastWords < 66) return;
    lastWords = now;
    const s = now / 1000;
    title.draw(s); tag.draw(s); dateMark.draw(s);
    if (!own) {
      const m = new Date().getMinutes();
      if (m !== lastMinute) {
        lastMinute = m;
        const w = words();
        if (w.title !== current.title || w.tag !== current.tag || w.date !== current.date) { current = w; buildWords(); }
      }
    }
  }

  const snap = document.getElementById("snap");
  const picks = [...document.querySelectorAll("[data-theme-pick]")];
  function mark() {
    for (const b of picks) b.setAttribute("aria-checked", String(b.dataset.themePick === root.dataset.theme));
  }

  function setTheme(name, at) {
    if (!THEMES.includes(name) || name === root.dataset.theme) return;
    const dpr = pondCanvas.width / innerWidth;
    if (!reduce) {
      snap.width = pondCanvas.width; snap.height = pondCanvas.height;
      const s = snap.getContext("2d");
      s.drawImage(pondCanvas, 0, 0);
      for (const [m, cv] of [[title, titleCanvas], [tag, tagCanvas], [dateMark, dateCanvas]]) {
        for (const c of [m.glow, cv]) {
          const r = c && c.getBoundingClientRect();
          if (!r || !r.width || !c.width) continue;
          s.filter = c === m.glow ? `blur(${14 * dpr}px)` : "none";
          s.drawImage(c, r.left * dpr, r.top * dpr, r.width * dpr, r.height * dpr);
        }
      }
      s.filter = "none";
      s.setTransform(1, 0, 0, 1, 0, 0); s.globalAlpha = 1;
      const x = at ? at.x : innerWidth / 2, y = at ? at.y : innerHeight / 2;
      snap.style.setProperty("--x", x + "px");
      snap.style.setProperty("--y", y + "px");
      snap.classList.remove("wipe");
      snap.classList.add("show");
      void snap.offsetWidth;
      snap.classList.add("wipe");
    }
    root.dataset.theme = name;
    if (!fixed) store.set(name);
    title.refresh(); tag.refresh(); dateMark.refresh();
    pond.colors();
    mark();
  }
  snap.addEventListener("transitionend", () => snap.classList.remove("show", "wipe"));
  for (const b of picks) b.addEventListener("click", e => {
    const r = b.getBoundingClientRect();
    setTheme(b.dataset.themePick, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
    e.stopPropagation();
  });
  mark();

  const PAW_KEY = "ascii-koi-paw";
  const DOCK_KEY = "ascii-koi-dock";
  const pawBtn = document.getElementById("paw-toggle");
  const dockBtn = document.getElementById("dock-toggle");
  const NEWTAB_KEY = "ascii-koi-newtab";
  const newTabBtn = document.getElementById("newtab-toggle");
  let newTab = (() => { try { return localStorage.getItem(NEWTAB_KEY) === "1"; } catch (e) { return false; } })();
  const syncNewTabUi = () => {
    if (!newTabBtn) return;
    newTabBtn.setAttribute("aria-pressed", String(newTab));
    newTabBtn.title = newTab ? "Open links in new tab: on" : "Open links in new tab: off";
  };
  const shortcutsEl = document.getElementById("shortcuts");
  let pawEnabled = (() => { try { return localStorage.getItem(PAW_KEY) !== "0"; } catch (e) { return true; } })();
  let dockOpen = (() => { try { return localStorage.getItem(DOCK_KEY) !== "0"; } catch (e) { return true; } })();

  const syncPawUi = () => {
    document.body.classList.toggle("paw-on", pawEnabled);
    if (!pawBtn) return;
    pawBtn.setAttribute("aria-pressed", String(pawEnabled));
    pawBtn.title = pawEnabled ? "Cat paw: on" : "Cat paw: off";
  };
  const syncDockUi = () => {
    if (shortcutsEl) shortcutsEl.hidden = !dockOpen;
    if (!dockBtn) return;
    dockBtn.setAttribute("aria-pressed", String(dockOpen));
    dockBtn.title = dockOpen ? "Shortcuts: shown" : "Shortcuts: hidden";
  };
  pawBtn?.addEventListener("click", e => {
    e.stopPropagation();
    pawEnabled = !pawEnabled;
    try { localStorage.setItem(PAW_KEY, pawEnabled ? "1" : "0"); } catch (e) {  }
    syncPawUi();
  });
  dockBtn?.addEventListener("click", e => {
    e.stopPropagation();
    dockOpen = !dockOpen;
    try { localStorage.setItem(DOCK_KEY, dockOpen ? "1" : "0"); } catch (e) {  }
    syncDockUi();
  });
  newTabBtn?.addEventListener("click", e => {
    e.stopPropagation();
    newTab = !newTab;
    try { localStorage.setItem(NEWTAB_KEY, newTab ? "1" : "0"); } catch (e) {}
    syncNewTabUi();
    renderShortcuts();
  });
  syncPawUi();
  syncDockUi();
  syncNewTabUi();

  const onUi = e => e.target.closest && e.target.closest(".ui, .shortcuts, .top-controls, .search");
  let held = null, fedAt = 0;
  const feedAt = (x, y) => { const now = performance.now(); if (now - fedAt < 500) return; fedAt = now; pond.feed(x, y); };
  addEventListener("pointerdown", e => {
    if (e.button !== 0 || onUi(e)) return;

    if (e.pointerType === "touch" || e.pointerType === "pen") {
      clearTimeout(held?.timer);
      held = { x: e.clientX, y: e.clientY, at: performance.now(), timer: setTimeout(() => { if (held) { feedAt(held.x, held.y); held = null; } }, 450) };
      return;
    }
    if (pawEnabled) pond.paw(e.clientX, e.clientY);
  });
  addEventListener("pointermove", e => { if (held && Math.hypot(e.clientX - held.x, e.clientY - held.y) > 14) { clearTimeout(held.timer); held = null; } });
  addEventListener("pointerup", () => { if (held) { clearTimeout(held.timer); if (pawEnabled) pond.paw(held.x, held.y); held = null; } });
  addEventListener("pointercancel", () => { if (held) clearTimeout(held.timer); held = null; });
  addEventListener("contextmenu", e => {
    if (onUi(e)) return;
    e.preventDefault();
    if (held) { clearTimeout(held.timer); held = null; }
    feedAt(e.clientX, e.clientY);
  });

  const CUSTOM_KEY = "ascii-koi-shortcuts";
  const readShortcuts = () => {
    try {
      const v = JSON.parse(localStorage.getItem(CUSTOM_KEY) || "[]");
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  };
  const writeShortcuts = v => {
    try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(v)); } catch (e) {  }
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.sync) {
      try { const p = chrome.storage.sync.set({ [CUSTOM_KEY]: v }); p && p.catch && p.catch(() => {}); } catch (e) {}
    }
  };
  const faviconUrl = url => {
    if (typeof chrome !== "undefined" && chrome.runtime?.getURL) {
      return `${chrome.runtime.getURL("/_favicon/")}?pageUrl=${encodeURIComponent(url)}&size=64`;
    }
    try {
      const host = new URL(url).hostname;
      return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`;
    } catch (e) { return ""; }
  };
  const normalizeUrl = raw => {
    const s = raw.trim();
    if (!s) return "";
    return /^(https?|chrome|chrome-extension|edge|about|file):/i.test(s) ? s : /^[a-z][a-z\d+\-.]*:(?!\d+(\/|$))/i.test(s) ? "" : `https://${s}`;
  };
  const labelFor = (title, url) => {
    if (title && title.trim()) return title.trim();
    try { return new URL(url).hostname.replace(/^www\./, ""); } catch (e) { return url; }
  };

  let formMode = null;
  let dragIdx = -1;

  function renderShortcuts() {
    if (!shortcutsEl) return;
    const items = readShortcuts();
    shortcutsEl.textContent = "";

    const grid = document.createElement("div");
    grid.className = "shortcut-grid";

    items.forEach((item, idx) => {
      const wrap = document.createElement("div");
      wrap.className = "shortcut-wrap";
      wrap.draggable = true;

      wrap.addEventListener("dragstart", e => {
        dragIdx = idx;
        wrap.classList.add("dragging");
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", String(idx));
        }
      });
      wrap.addEventListener("dragend", () => {
        dragIdx = -1;
        wrap.classList.remove("dragging");
        grid.querySelectorAll(".drag-over").forEach(el => el.classList.remove("drag-over"));
      });
      wrap.addEventListener("dragover", e => {
        if (dragIdx < 0 || dragIdx === idx) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
        wrap.classList.add("drag-over");
      });
      wrap.addEventListener("dragleave", () => wrap.classList.remove("drag-over"));
      wrap.addEventListener("drop", e => {
        e.preventDefault();
        wrap.classList.remove("drag-over");
        if (dragIdx < 0 || dragIdx === idx) return;
        const next = readShortcuts();
        const [moved] = next.splice(dragIdx, 1);
        if (!moved) return;
        next.splice(idx, 0, moved);
        dragIdx = -1;
        writeShortcuts(next);
        renderShortcuts();
      });

      const a = document.createElement("a");
      a.className = "shortcut";
      a.href = item.url;
      if (newTab) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
      const name = labelFor(item.title, item.url);
      a.title = `${name}\n${item.url}`;

      const icon = document.createElement("span");
      icon.className = "shortcut-icon";
      const img = document.createElement("img");
      img.alt = "";
      img.src = faviconUrl(item.url);
      const letterTile = () => {
        icon.textContent = name.charAt(0).toUpperCase() || "?";
        let hsh = 0; for (const ch of name) hsh = (hsh * 31 + ch.charCodeAt(0)) >>> 0;
        icon.style.background = `hsl(${hsh % 360} 38% 46% / 0.38)`;
      };
      img.addEventListener("error", letterTile);
      img.addEventListener("load", () => { if (img.naturalWidth && img.naturalWidth <= 16) letterTile(); });
      icon.appendChild(img);

      const label = document.createElement("span");
      label.className = "shortcut-label";
      label.textContent = name;

      a.append(icon, label);

      const actions = document.createElement("div");
      actions.className = "shortcut-actions";

      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "shortcut-act";
      edit.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`;
      edit.title = `Edit ${name}`;
      edit.setAttribute("aria-label", `Edit ${name}`);
      edit.addEventListener("click", e => {
        e.preventDefault();
        e.stopPropagation();
        formMode = { mode: "edit", idx };
        renderShortcuts();
        shortcutsEl.querySelector(".shortcut-form input")?.focus();
      });

      const del = document.createElement("button");
      del.type = "button";
      del.className = "shortcut-act";
      del.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
      del.title = `Remove ${name}`;
      del.setAttribute("aria-label", `Remove ${name}`);
      del.addEventListener("click", e => {
        e.preventDefault();
        e.stopPropagation();
        const next = readShortcuts();
        next.splice(idx, 1);
        writeShortcuts(next);
        if (formMode?.mode === "edit" && formMode.idx === idx) formMode = null;
        renderShortcuts();
      });

      actions.append(edit, del);
      wrap.append(a, actions);
      grid.appendChild(wrap);
    });

    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "shortcut shortcut-add";
    addBtn.setAttribute("aria-label", "Add shortcut");
    addBtn.innerHTML = `<span class="shortcut-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg></span><span class="shortcut-label">Add</span>`;
    addBtn.addEventListener("click", () => {
      formMode = formMode?.mode === "add" ? null : { mode: "add" };
      renderShortcuts();
      if (formMode) shortcutsEl.querySelector(".shortcut-form input")?.focus();
    });
    grid.appendChild(addBtn);
    shortcutsEl.appendChild(grid);

    if (formMode) {
      const editing = formMode.mode === "edit" ? items[formMode.idx] : null;
      const form = document.createElement("form");
      form.className = "shortcut-form";

      const nameIn = document.createElement("input");
      nameIn.type = "text";
      nameIn.placeholder = "Name (optional)";
      nameIn.value = editing ? editing.title || "" : "";
      nameIn.setAttribute("aria-label", "Shortcut name");

      const urlIn = document.createElement("input");
      urlIn.type = "text";
      urlIn.placeholder = "https://example.com";
      urlIn.value = editing ? editing.url || "" : "";
      urlIn.required = true;
      urlIn.setAttribute("aria-label", "Website URL");

      const saveBtn = document.createElement("button");
      saveBtn.type = "submit";
      saveBtn.textContent = editing ? "Update" : "Save";

      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.textContent = "Cancel";
      cancelBtn.addEventListener("click", () => { formMode = null; renderShortcuts(); });

      form.addEventListener("submit", e => {
        e.preventDefault();
        const url = normalizeUrl(urlIn.value);
        if (!url) return;
        const entry = { title: labelFor(nameIn.value, url), url };
        const next = readShortcuts();
        if (formMode.mode === "edit" && next[formMode.idx]) next[formMode.idx] = entry;
        else next.push(entry);
        writeShortcuts(next);
        formMode = null;
        renderShortcuts();
      });

      form.append(nameIn, urlIn, saveBtn, cancelBtn);
      shortcutsEl.appendChild(form);
    }
  }

  renderShortcuts();

  const hasSync = typeof chrome !== "undefined" && chrome.storage && chrome.storage.sync;
  const syncSet = v => { try { const p = chrome.storage.sync.set({ [CUSTOM_KEY]: v }); p && p.catch && p.catch(() => {}); } catch (e) {} };
  if (hasSync) {
    chrome.storage.sync.get([CUSTOM_KEY], res => {
      const synced = res && res[CUSTOM_KEY], local = readShortcuts();
      if (Array.isArray(synced) && synced.length && !local.length) {
        try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(synced)); } catch (e) {}
        renderShortcuts();
      } else if (local.length && (!Array.isArray(synced) || !synced.length)) syncSet(local);
    });
    chrome.storage.onChanged && chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "sync" || !changes[CUSTOM_KEY]) return;
      const next = changes[CUSTOM_KEY].newValue;
      if (!Array.isArray(next)) return;
      try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(next)); } catch (e) {}
      renderShortcuts();
    });
  }

  shortcutsEl?.addEventListener("keydown", e => {
    const cur = e.target.closest && e.target.closest(".shortcut-grid .shortcut");
    if (!cur || e.ctrlKey || e.metaKey) return;
    const items = [...shortcutsEl.querySelectorAll(".shortcut-grid .shortcut")], i = items.indexOf(cur);
    const move = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (e.altKey && move && cur.classList.contains("shortcut") && !cur.classList.contains("shortcut-add")) {
      const list = readShortcuts(), j = i + move;
      if (j < 0 || j >= list.length) return;
      e.preventDefault();
      [list[i], list[j]] = [list[j], list[i]];
      writeShortcuts(list); renderShortcuts();
      shortcutsEl.querySelectorAll(".shortcut-grid .shortcut")[j]?.focus();
      return;
    }
    if (e.altKey) return;
    let to = -1;
    if (move) to = (i + move + items.length) % items.length;
    else if (e.key === "Home") to = 0;
    else if (e.key === "End") to = items.length - 1;
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const r = cur.getBoundingClientRect(), dir = e.key === "ArrowDown" ? 1 : -1;
      let best = Infinity;
      items.forEach((it, j) => {
        const b = it.getBoundingClientRect(), dy = (b.top - r.top) * dir;
        if (dy < r.height * 0.5) return;
        const score = dy * 4 + Math.abs(b.left - r.left);
        if (score < best) { best = score; to = j; }
      });
    }
    if (to >= 0) { e.preventDefault(); items[to].focus(); }
  });

  let userPaused = false;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { if (!pond.paused) pond.pause(true); }
    else if (!userPaused) pond.pause(false);
  });

  const searchForm = document.getElementById("search"), searchIn = document.getElementById("search-input");
  const openUrl = url => { if (newTab) window.open(url, "_blank", "noopener"); else location.assign(url); };
  const runSearch = raw => {
    const s = raw.trim();
    if (!s) return;
    if (!/\s/.test(s)) {
      if (/^localhost(:\d+)?([\/?#].*)?$/i.test(s)) return openUrl("http://" + s);
      if (/^(https?|chrome|chrome-extension|edge|about|file):/i.test(s) || /^[\w-]+(\.[\w-]+)+(:\d+)?([\/?#].*)?$/.test(s)) {
        const u = normalizeUrl(s);
        if (u) return openUrl(u);
      }
    }
    if (typeof chrome !== "undefined" && chrome.search && chrome.search.query) {
      chrome.search.query({ text: s, disposition: newTab ? "NEW_TAB" : "CURRENT_TAB" });
    } else openUrl("https://duckduckgo.com/?q=" + encodeURIComponent(s));
  };
  searchForm?.addEventListener("submit", e => { e.preventDefault(); runSearch(searchIn.value); searchIn.value = ""; });
  searchIn?.addEventListener("keydown", e => { if (e.key === "Escape") { searchIn.value = ""; searchIn.blur(); } });

  addEventListener("keydown", e => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.("input, textarea")) return;
    const n = "123".indexOf(e.key);
    if (n >= 0) setTheme(THEMES[n]);
    else if (e.key === "t" || e.key === "T") setTheme(THEMES[(THEMES.indexOf(root.dataset.theme) + 1) % 3]);
    else if (e.key === "q" || e.key === "Q") cycleLook("quality", ["auto", "low", "med", "high"], v => pond.setQuality(v));
    else if (e.key === "w" || e.key === "W") cycleLook("weather", ["auto", "none", "rain", "snow", "leaves", "blossom"], v => pond.setWeather(v));
    else if (e.key === "n" || e.key === "N") cycleLook("sky", ["on", "off"], v => pond.setSky(v === "on"));
    else if (e.key === "/" && searchIn && !bare) { e.preventDefault(); searchIn.focus(); }
    else if (e.key === "c" || e.key === "C") cycleLook("crisptext", ["on", "off"], () => buildWords());
    else if (e.key === "m" || e.key === "M") cycleLook("lure", ["on", "off"], v => { if (v === "off") pond.lure(null); });
    else if (e.key === "d" || e.key === "D") toggleDebug();
    else if (e.key === " ") { e.preventDefault(); userPaused = pond.pause(); document.body.classList.toggle("paused", userPaused); }
  });

  const ptr = { x: 0, y: 0, at: 0, inside: false, ui: false, type: "mouse" };
  addEventListener("pointermove", e => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.at = performance.now(); ptr.inside = true; ptr.type = e.pointerType; ptr.ui = !!onUi(e); });
  addEventListener("pointerdown", () => { ptr.at = performance.now(); });
  document.documentElement.addEventListener("mouseleave", () => { ptr.inside = false; });
  setInterval(() => {
    const still = performance.now() - ptr.at;
    if (looks.lure !== "off" && !document.hidden && ptr.inside && ptr.type === "mouse" && !ptr.ui && still > 1200 && still < 25000) pond.lure(ptr.x, ptr.y);
    else pond.lure(null);
  }, 250);

  const dbgEl = document.getElementById("debug");
  let dbgTimer = 0;
  function toggleDebug() {
    if (!dbgEl) return;
    dbgEl.hidden = !dbgEl.hidden;
    clearInterval(dbgTimer);
    if (dbgEl.hidden) return;
    const upd = () => {
      const s = pond.stats;
      dbgEl.textContent = `fps ${s.fps.toFixed(0)}  draw ${s.drawFps.toFixed(0)}/s  render ${s.renderMs.toFixed(1)}ms\n` +
        `quality ${s.quality} (${s.mode})  cell ${s.cell}  grid ${s.grid}\n` +
        `fish ${s.fish}  scale ${s.K}  ${s.size} @${(+s.dpr).toFixed(2)}x\n` +
        `crisp ${looks.crisptext}  curiosity ${looks.lure}  idle ${q.get("fps") === "60" ? "60" : "30"}fps`;
    };
    upd(); dbgTimer = setInterval(upd, 250);
  }

  let idle = 0;
  const wake = () => { ui.classList.remove("idle"); clearTimeout(idle); idle = setTimeout(() => ui.classList.add("idle"), 3500); };
  addEventListener("pointermove", wake);
  addEventListener("keydown", wake);
  wake();

  const koiCountEl = document.getElementById("koi-count");
  function updateKoiCount() {
    if (!koiCountEl) return;
    koiCountEl.textContent = `${pond.count} koi${pond.qualityLevel !== "high" ? " · " + pond.qualityLevel : ""}`;
  }
  updateKoiCount();

  let flashTimer = 0;
  function cycleLook(key, list, apply) {
    looks[key] = list[(list.indexOf(looks[key]) + 1) % list.length];
    apply(looks[key]); saveLooks();
    if (!koiCountEl) return;
    koiCountEl.textContent = `${{ quality: "quality", style: "style", weather: "weather", sky: "time of day", crisptext: "crisp text", lure: "koi curiosity" }[key]}: ${looks[key]}`;
    clearTimeout(flashTimer); flashTimer = setTimeout(updateKoiCount, 2400);
  }

  let resizeTimer = 0;
  addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { pond.size(innerWidth, innerHeight); buildWords(); updateKoiCount(); }, 90);
  });

  pond.start();
  buildWords().then(() => { box.classList.add("go"); requestAnimationFrame(frame); });

  document.fonts?.load(`600 12px "Geist Mono"`).then(() => pond.colors());
})();