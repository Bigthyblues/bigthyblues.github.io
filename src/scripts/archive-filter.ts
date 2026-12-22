import { attachSearchEasterEgg } from "./search-easter-egg";

type FilterGroup = "character" | "type" | "year" | "month";

const FILTER_GROUPS: FilterGroup[] = ["character", "type", "year", "month"];
const FILTER_STATE_TTL = 30 * 60 * 1000;

const isFilterGroup = (value: string | undefined): value is FilterGroup =>
  value === "character" || value === "type" || value === "year" || value === "month";

interface IndexedCard {
  el: HTMLElement;
  characters: string[];
  type: string;
  isFanart: boolean;
  year: string;
  month: string;
  searchText: string;
  groupEl: HTMLElement | null;
}

export interface ArchiveFilterOptions {
  rootSelector: string;
  cardSelector: string;
  groupSelector?: string;
  loadMoreSelector: string;
  sentinelSelector: string;
  batchSize: number;
  rootMargin: string;
  filterStateKey: string;
  preferencesKey?: string;
  onCardVisible: (card: HTMLElement) => void;
  onExtraClick?: (target: Element) => boolean;
  onEscape?: () => void;
}

export function initArchiveFilter(options: ArchiveFilterOptions) {
  const root = document.querySelector(options.rootSelector);
  if (!(root instanceof HTMLElement)) return;

  const search = root.querySelector("[data-search]");
  const searchClear = root.querySelector("[data-search-clear]");
  const mobileMenu = root.querySelector("[data-mobile-menu]");
  const mobileMenuToggle = root.querySelector("[data-mobile-menu-toggle]");
  const mobileFilterToggle = root.querySelector("[data-mobile-filter-toggle]");
  const mobileFilterModal = root.querySelector("[data-mobile-filter-modal]");
  const emptyMessage = root.querySelector("[data-empty]") as HTMLElement | null;
  const loadMoreButton = root.querySelector(options.loadMoreSelector) as HTMLButtonElement | null;
  const loadSentinel = root.querySelector(options.sentinelSelector);

  // Build an in-memory index once so filtering and facet counting never touch DOM datasets again.
  const indexedCards: IndexedCard[] = [...root.querySelectorAll(options.cardSelector)]
    .filter((card): card is HTMLElement => card instanceof HTMLElement)
    .map((el) => ({
      el,
      characters: (el.dataset.characters ?? "").split("|").filter(Boolean),
      type: el.dataset.type ?? "",
      isFanart: el.dataset.isFanart === "true",
      year: el.dataset.year ?? "",
      month: el.dataset.month ?? "",
      searchText: el.dataset.searchtext ?? el.dataset.title ?? "",
      groupEl: options.groupSelector ? (el.closest(options.groupSelector) as HTMLElement | null) : null
    }));

  const groups = options.groupSelector
    ? [...root.querySelectorAll(options.groupSelector)].filter((group): group is HTMLElement => group instanceof HTMLElement)
    : [];

  const filterButtons = [...root.querySelectorAll("[data-filter]")]
    .filter((item): item is HTMLElement => item instanceof HTMLElement)
    .map((el) => ({
      el,
      group: el.dataset.filter,
      value: el.dataset.value ?? "all",
      countEl: el.querySelector("[data-count]") as HTMLElement | null
    }))
    .filter((entry): entry is { el: HTMLElement; group: FilterGroup; value: string; countEl: HTMLElement | null } =>
      isFilterGroup(entry.group)
    );

  const fanartToggles = [...root.querySelectorAll("[data-fanart-toggle]")].filter(
    (item): item is HTMLButtonElement => item instanceof HTMLButtonElement
  );

  let visibleLimit = options.batchSize;

  const filters = {
    character: "all",
    type: "all",
    year: "all",
    month: "all",
    query: "",
    showFanart: true,
    squareThumbnails: true,
    showTitles: true
  };

  const preferenceKeys = ["showFanart", "squareThumbnails", "showTitles"] as const;

  const valuesForGroup = (card: IndexedCard, group: FilterGroup) => {
    if (group === "character") return card.characters;
    const value = card[group];
    return value ? [value] : [];
  };

  const isValidFilterValue = (group: FilterGroup, value: string) =>
    value === "all" || indexedCards.some((card) => valuesForGroup(card, group).includes(value));

  const syncFilterButtons = () => {
    for (const btn of filterButtons) {
      btn.el.classList.toggle("is-active", btn.value === filters[btn.group]);
    }
  };

  const syncDisplayOptions = () => {
    if (!options.preferencesKey) return;
    root.classList.toggle("full-thumbnails", !filters.squareThumbnails);
    root.classList.toggle("hide-captions", !filters.showTitles);
    root.querySelectorAll<HTMLButtonElement>("[data-display-toggle]").forEach((button) => {
      const active = button.dataset.displayToggle === "squareThumbnails" ? filters.squareThumbnails : filters.showTitles;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  };

  const syncSearchClear = () => {
    if (searchClear instanceof HTMLButtonElement) {
      searchClear.hidden = filters.query === "";
    }
  };

  const saveFilterState = () => {
    if (options.preferencesKey) {
      try {
        window.localStorage.setItem(
          options.preferencesKey,
          JSON.stringify(Object.fromEntries(preferenceKeys.map((key) => [key, filters[key]])))
        );
      } catch {
        // Ignore unavailable localStorage.
      }
    }
    try {
      window.sessionStorage.setItem(options.filterStateKey, JSON.stringify({ savedAt: Date.now(), filters }));
    } catch {
      // Ignore unavailable sessionStorage.
    }
  };

  const restorePreferences = () => {
    if (!options.preferencesKey) return;
    try {
      const preferences = JSON.parse(window.localStorage.getItem(options.preferencesKey) ?? "{}");
      for (const key of preferenceKeys) {
        if (typeof preferences?.[key] === "boolean") filters[key] = preferences[key];
      }
    } catch {
      // Keep default preferences.
    }
  };

  const restoreFilterState = () => {
    try {
      const rawState = window.sessionStorage.getItem(options.filterStateKey);
      if (!rawState) return;

      const state = JSON.parse(rawState);
      if (!state || Date.now() - Number(state.savedAt) > FILTER_STATE_TTL) {
        window.sessionStorage.removeItem(options.filterStateKey);
        return;
      }

      const savedFilters = state.filters;
      if (!savedFilters || typeof savedFilters !== "object") return;

      for (const group of FILTER_GROUPS) {
        const value = savedFilters[group];
        if (typeof value === "string" && isValidFilterValue(group, value)) filters[group] = value;
      }

      if (typeof savedFilters.query === "string") filters.query = savedFilters.query;
      if (!options.preferencesKey && typeof savedFilters.showFanart === "boolean") {
        filters.showFanart = savedFilters.showFanart;
      }
      if (search instanceof HTMLInputElement) search.value = filters.query;
      syncSearchClear();
      syncFilterButtons();
    } catch {
      window.sessionStorage.removeItem(options.filterStateKey);
    }
  };

  const closeMobileMenu = () => {
    if (mobileMenu instanceof HTMLElement) mobileMenu.classList.remove("is-open");
    if (mobileMenuToggle instanceof HTMLButtonElement) mobileMenuToggle.setAttribute("aria-expanded", "false");
  };

  const closeMobileFilters = () => {
    if (mobileFilterModal instanceof HTMLElement) mobileFilterModal.hidden = true;
    if (mobileFilterToggle instanceof HTMLButtonElement) mobileFilterToggle.setAttribute("aria-expanded", "false");
    document.body.classList.remove("has-mobile-filter");
  };

  const openMobileFilters = () => {
    closeMobileMenu();
    if (mobileFilterModal instanceof HTMLElement) mobileFilterModal.hidden = false;
    if (mobileFilterToggle instanceof HTMLButtonElement) mobileFilterToggle.setAttribute("aria-expanded", "true");
    document.body.classList.add("has-mobile-filter");
  };

  const matchesCard = (card: IndexedCard, overrides: Partial<typeof filters> = {}) => {
    const active = overrides.character || overrides.type || overrides.year || overrides.month || overrides.showFanart !== undefined
      ? { ...filters, ...overrides }
      : filters;
    const allowsFanart = active.type === "fanart" || active.showFanart;

    return (
      (allowsFanart || !card.isFanart) &&
      (active.character === "all" || card.characters.includes(active.character)) &&
      (active.type === "all" || card.type === active.type) &&
      (active.year === "all" || card.year === active.year) &&
      (active.month === "all" || card.month === active.month) &&
      (active.query === "" || card.searchText.includes(active.query))
    );
  };

  const syncFanartToggle = () => {
    const forceFanart = filters.type === "fanart";
    const isOn = forceFanart || filters.showFanart;

    for (const item of fanartToggles) {
      item.classList.toggle("is-active", isOn);
      item.disabled = forceFanart;
      item.setAttribute("aria-pressed", String(isOn));
      item.title = forceFanart ? "Fanart type is selected" : "";
    }
  };

  const updateCounts = () => {
    syncFanartToggle();
    const counts = Object.fromEntries(FILTER_GROUPS.map((group) => [group, new Map<string, number>()])) as Record<
      FilterGroup,
      Map<string, number>
    >;
    const allCounts = Object.fromEntries(FILTER_GROUPS.map((group) => [group, 0])) as Record<FilterGroup, number>;

    for (const group of FILTER_GROUPS) {
      const overrides: Partial<typeof filters> = { [group]: "all" };
      if (group === "type") overrides.showFanart = true;
      for (const card of indexedCards) {
        if (!matchesCard(card, overrides)) continue;
        allCounts[group] += 1;
        for (const value of valuesForGroup(card, group)) {
          counts[group].set(value, (counts[group].get(value) ?? 0) + 1);
        }
      }
    }

    for (const btn of filterButtons) {
      const count = btn.value === "all" ? allCounts[btn.group] : counts[btn.group].get(btn.value) ?? 0;
      if (btn.countEl) btn.countEl.textContent = `(${count})`;
      btn.el.toggleAttribute("disabled", btn.value !== "all" && count === 0 && !btn.el.classList.contains("is-active"));
    }
  };

  const render = (refreshCounts = true) => {
    const matchedCards = indexedCards.filter((card) => matchesCard(card));
    const visibleCards = new Set(matchedCards.slice(0, visibleLimit));
    const visibleGroups = new Set<HTMLElement>();

    for (const card of indexedCards) {
      const shouldShow = visibleCards.has(card);
      if (card.el.hidden === shouldShow) card.el.hidden = !shouldShow;
      if (shouldShow) {
        options.onCardVisible(card.el);
        if (card.groupEl) visibleGroups.add(card.groupEl);
      }
    }

    for (const group of groups) {
      const shouldHide = !visibleGroups.has(group);
      if (group.hidden !== shouldHide) group.hidden = shouldHide;
    }

    if (emptyMessage) emptyMessage.hidden = matchedCards.length !== 0;
    if (loadMoreButton) {
      const remaining = Math.max(matchedCards.length - visibleLimit, 0);
      loadMoreButton.hidden = remaining === 0;
      loadMoreButton.textContent = `Load more (${remaining})`;
    }
    if (refreshCounts) updateCounts();
  };

  const revealMore = () => {
    visibleLimit += options.batchSize;
    render(false);
  };

  const resetVisible = () => {
    visibleLimit = options.batchSize;
  };

  root.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    if (target.closest("[data-mobile-menu-toggle]")) {
      const isOpen = mobileMenu instanceof HTMLElement && mobileMenu.classList.toggle("is-open");
      if (mobileMenuToggle instanceof HTMLButtonElement) mobileMenuToggle.setAttribute("aria-expanded", String(Boolean(isOpen)));
      return;
    }

    if (target.closest("[data-mobile-filter-toggle]")) {
      openMobileFilters();
      return;
    }

    if (target.closest("[data-mobile-filter-close]") || target === mobileFilterModal) {
      closeMobileFilters();
      return;
    }

    if (target.closest("[data-search-clear]")) {
      if (!(search instanceof HTMLInputElement)) return;
      search.value = "";
      filters.query = "";
      syncSearchClear();
      resetVisible();
      render();
      saveFilterState();
      search.focus();
      return;
    }

    if (options.onExtraClick?.(target)) return;

    const displayToggle = target.closest<HTMLButtonElement>("[data-display-toggle]");
    const displayKey = displayToggle?.dataset.displayToggle;
    if (displayKey === "squareThumbnails" || displayKey === "showTitles") {
      filters[displayKey] = !filters[displayKey];
      syncDisplayOptions();
      saveFilterState();
      return;
    }

    const fanartToggle = target.closest("[data-fanart-toggle]");
    if (fanartToggle instanceof HTMLButtonElement && filters.type !== "fanart") {
      filters.showFanart = !filters.showFanart;
      closeMobileMenu();
      resetVisible();
      render();
      saveFilterState();
      return;
    }

    const button = target.closest("[data-filter]");
    if (!(button instanceof HTMLElement)) return;

    const group = button.dataset.filter;
    if (!isFilterGroup(group)) return;

    filters[group] = button.dataset.value ?? "all";
    closeMobileMenu();
    resetVisible();
    syncFilterButtons();
    render();
    saveFilterState();
  });

  search?.addEventListener("input", () => {
    if (!(search instanceof HTMLInputElement)) return;
    filters.query = search.value.trim().toLowerCase();
    syncSearchClear();
    resetVisible();
    render();
    saveFilterState();
  });

  attachSearchEasterEgg(search, searchClear);

  loadMoreButton?.addEventListener("click", revealMore);

  if (loadSentinel instanceof Element && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        if (loadMoreButton?.hidden) return;
        revealMore();
      },
      { rootMargin: options.rootMargin }
    );
    observer.observe(loadSentinel);
  }

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    closeMobileMenu();
    closeMobileFilters();
    options.onEscape?.();
  });

  restoreFilterState();
  restorePreferences();
  syncDisplayOptions();

  const hasCustomFilter =
    filters.character !== "all" ||
    filters.type !== "all" ||
    filters.year !== "all" ||
    filters.month !== "all" ||
    filters.query !== "" ||
    !filters.showFanart;

  // Initial HTML already renders SSR counts for the default unfiltered view.
  render(hasCustomFilter);
}
