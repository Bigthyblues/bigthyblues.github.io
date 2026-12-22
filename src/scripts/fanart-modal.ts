import { describeFanartSource, safeExternalUrl } from "../lib/fanart";

function updateExternalAnchor(link: Element | null, text: string, url: string) {
  if (!(link instanceof HTMLAnchorElement)) return;
  const safe = safeExternalUrl(url);

  if (safe) {
    link.textContent = text;
    link.href = safe;
    link.removeAttribute("aria-disabled");
    link.setAttribute("target", "_blank");
    link.setAttribute("rel", "noopener noreferrer");
    return;
  }

  link.textContent = text;
  link.removeAttribute("href");
  link.removeAttribute("target");
  link.removeAttribute("rel");
  link.setAttribute("aria-disabled", "true");
}

export function createFanartModal() {
  const modal = document.querySelector("[data-fanart-modal]");
  const titleEl = document.querySelector("[data-fanart-modal-title]");
  const sourceEl = document.querySelector("[data-fanart-modal-source]");
  const artistEl = document.querySelector("[data-fanart-modal-artist]");

  const close = () => {
    if (modal instanceof HTMLElement) modal.hidden = true;
  };

  const open = (button: HTMLElement) => {
    if (!(modal instanceof HTMLElement)) return;
    const sourceUrl = button.dataset.fanartSource ?? "";
    const sourceStatus = button.dataset.fanartSourceStatus ?? "";
    const artistUrl = button.dataset.fanartArtistUrl ?? "";
    const artistStatus = button.dataset.fanartArtistStatus ?? "";
    const artistName = button.dataset.fanartArtist ?? "Unknown artist";

    if (titleEl instanceof HTMLElement) titleEl.textContent = button.dataset.fanartTitle ?? "Fanart";

    const sourceLabel = safeExternalUrl(sourceUrl)
      ? sourceStatus
        ? `Original source (${describeFanartSource(sourceUrl, sourceStatus)})`
        : "Original source"
      : describeFanartSource(sourceUrl, sourceStatus);
    updateExternalAnchor(sourceEl, sourceLabel, sourceUrl);

    const artistLabel = safeExternalUrl(artistUrl)
      ? artistStatus
        ? `${artistName} (${describeFanartSource(artistUrl, artistStatus)})`
        : artistName
      : `${artistName}${artistUrl || artistStatus ? ` (${describeFanartSource(artistUrl, artistStatus)})` : ""}`;
    updateExternalAnchor(artistEl, artistLabel, artistUrl);

    modal.hidden = false;
  };

  modal?.addEventListener("click", (event) => {
    const target = event.target;
    if (target === modal || (target instanceof Element && target.closest("[data-fanart-close]"))) {
      close();
    }
  });

  return { open, close };
}
