const PILL_ALLOWED = {
  focus: new Set(["gooner", "balanced", "gamer"]),
  tone: new Set(["vanilla", "spicy", "kink"]),
  weight: new Set(["light", "heavy"]),
  rp: new Set(["1"])
};

const CONTEXT_KEYS = ["q", "category", "dependency", "focus", "tone", "weight", "rp", "pack", "dlcs"];

export function matchesMod(mod, query, category, dependency, filters = {}) {
  const terms = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!terms.every(term => mod.search.toLocaleLowerCase().includes(term))) return false;
  if (category && mod.category !== category) return false;
  if (dependency && !mod.dependencies.split(" ").includes(dependency)) return false;

  const focus = filters.focus || "";
  if (focus === "gooner" && !(Number(mod.focus) <= 2)) return false;
  if (focus === "balanced" && Number(mod.focus) !== 3) return false;
  if (focus === "gamer" && !(Number(mod.focus) >= 4)) return false;

  const tone = filters.tone || "";
  if (tone === "vanilla" && !(Number(mod.kink) <= 2)) return false;
  if (tone === "spicy" && Number(mod.kink) !== 3) return false;
  if (tone === "kink" && !(Number(mod.kink) >= 4)) return false;

  const weight = filters.weight || "";
  if (weight === "light" && !(Number(mod.weight) <= 2)) return false;
  if (weight === "heavy" && !(Number(mod.weight) >= 4)) return false;

  const rp = filters.rp || "";
  if (rp === "1" && !(Number(mod.rp) >= 4)) return false;

  return true;
}

export function initCatalog() {
  const catalog = document.querySelector(".rt-catalog");
  if (catalog) {
    const legacy = location.hash.match(/^#mod-(core|body|themes)$/);
    if (legacy) {
      location.replace(new URL(`mods/${legacy[1]}.html`, location.href));
      return;
    }
    const cards = [...catalog.querySelectorAll("[data-mod-card]")];
    const query = catalog.querySelector("#mod-search");
    const category = catalog.querySelector("#mod-category");
    const dependency = catalog.querySelector("#mod-dependency");
    const controls = { q: query, category, dependency };
    const pillState = { focus: "", tone: "", weight: "", rp: "" };
    const pillKeys = Object.keys(pillState);
    const pillButtons = {
      focus: [...catalog.querySelectorAll("[data-filter-focus]")],
      tone: [...catalog.querySelectorAll("[data-filter-tone]")],
      weight: [...catalog.querySelectorAll("[data-filter-weight]")],
      rp: [...catalog.querySelectorAll("[data-filter-rp]")]
    };
    const clearPillsBtn = catalog.querySelector("[data-reset-pills]");

    const attrName = key => `filter${key[0].toUpperCase()}${key.slice(1)}`;

    const syncPills = () => {
      let anyActive = false;
      for (const key of pillKeys) {
        if (pillState[key]) anyActive = true;
        for (const btn of pillButtons[key]) {
          const active = btn.dataset[attrName(key)] === pillState[key];
          btn.setAttribute("aria-pressed", String(active));
          btn.classList.toggle("is-active", active);
        }
      }
      if (clearPillsBtn) clearPillsBtn.hidden = !anyActive;
    };

    const readParams = () => {
      const params = new URLSearchParams(location.search);
      for (const [key, control] of Object.entries(controls)) {
        if (control) control.value = params.get(key) || "";
      }
      for (const key of pillKeys) {
        const val = params.get(key) || "";
        pillState[key] = PILL_ALLOWED[key].has(val) ? val : "";
      }
    };

    const filter = () => {
      syncPills();
      let visible = 0;
      for (const card of cards) {
        card.hidden = !matchesMod(card.dataset, query?.value || "", category?.value || "", dependency?.value || "", pillState);
        if (!card.hidden) visible++;
      }
      const countEl = catalog.querySelector("#mod-count");
      if (countEl) countEl.textContent = visible + (visible === 1 ? " mod" : " mods");
      const emptyEl = catalog.querySelector(".rt-catalog-empty");
      if (emptyEl) emptyEl.hidden = visible !== 0;
      catalog.querySelectorAll("[data-mod-group]").forEach(group => {
        group.hidden = !group.querySelector("[data-mod-card]:not([hidden])");
      });
      const url = new URL(location.href);
      for (const [key, control] of Object.entries(controls)) {
        if (control?.value) url.searchParams.set(key, control.value);
        else url.searchParams.delete(key);
      }
      for (const key of pillKeys) {
        if (pillState[key]) url.searchParams.set(key, pillState[key]);
        else url.searchParams.delete(key);
      }
      history.replaceState(null, "", url);
      for (const link of catalog.querySelectorAll("[data-mod-link]")) {
        const target = new URL(link.href);
        if (target.origin !== location.origin) continue;
        target.search = url.search;
        link.href = target.href;
      }
    };

    readParams();
    for (const [key, control] of Object.entries(controls)) {
      control?.addEventListener(key === "q" ? "input" : "change", filter);
    }
    for (const key of pillKeys) {
      const dsKey = attrName(key);
      for (const btn of pillButtons[key]) {
        btn.addEventListener("click", () => {
          const val = btn.dataset[dsKey];
          pillState[key] = pillState[key] === val ? "" : val;
          filter();
        });
      }
    }
    clearPillsBtn?.addEventListener("click", () => {
      for (const key of pillKeys) pillState[key] = "";
      filter();
    });
    catalog.querySelector("form")?.addEventListener("submit", event => event.preventDefault());
    catalog.querySelector("[data-reset-filters]")?.addEventListener("click", () => {
      if (query) query.value = "";
      if (category) category.value = "";
      if (dependency) dependency.value = "";
      for (const key of pillKeys) pillState[key] = "";
      filter();
      query?.focus();
    });
    window.addEventListener("pageshow", () => {
      readParams();
      filter();
    });
    filter();
  }

  const page = document.querySelector(".rt-mod-page");
  if (!page) return;
  const context = new URLSearchParams();
  const params = new URLSearchParams(location.search);
  for (const key of CONTEXT_KEYS) {
    if (params.get(key) !== null && params.get(key) !== "") context.set(key, params.get(key));
  }
  for (const link of page.querySelectorAll("[data-catalog-back], [data-mod-link]")) {
    const url = new URL(link.href);
    if (url.origin !== location.origin) continue;
    url.search = context.toString();
    link.href = url.href;
  }
  page.addEventListener("click", event => {
    const button = event.target.closest?.("[data-feature]");
    if (!button) return;
    page.querySelectorAll("[data-feature]").forEach(item =>
      item.setAttribute("aria-pressed", String(item.dataset.feature === button.dataset.feature)));
    page.querySelectorAll("[data-feature-copy]").forEach(copy =>
      copy.hidden = copy.dataset.featureCopy !== button.dataset.feature);
  });
}
