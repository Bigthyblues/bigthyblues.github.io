export function initMobileMenu(scope: ParentNode = document) {
  const menu = scope.querySelector("[data-mobile-menu]");
  const toggle = scope.querySelector("[data-mobile-menu-toggle]");
  if (!(menu instanceof HTMLElement) || !(toggle instanceof HTMLButtonElement)) return;

  const setOpen = (isOpen: boolean) => {
    menu.classList.toggle("is-open", isOpen);
    toggle.setAttribute("aria-expanded", String(isOpen));
    toggle.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
  };

  toggle.addEventListener("click", () => {
    setOpen(!menu.classList.contains("is-open"));
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
  });
}
