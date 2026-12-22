const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

export const safeExternalUrl = (value?: string) => {
  const trimmed = value?.trim() ?? "";
  return /^https?:\/\//i.test(trimmed) ? trimmed : "";
};

export function describeFanartSource(value?: string, status?: string): string {
  const source = value?.trim() ?? "";
  const note = status?.trim() ?? "";
  const key = `${source} ${note}`.toLowerCase();

  if (note.toLowerCase() === "deleted") return "Deleted";
  if (note.toLowerCase() === "sometimes unavailable" || key.includes("sometimes unavailable")) return "Sometimes unavailable";
  if (/^(dm|discord dm|private|private message|direct message)$/.test(source.toLowerCase()) || key.includes("dm")) return "Private message";
  if (key.includes("lock")) return "May be temporarily locked";
  if (key.includes("delete") || key.includes("remove")) return "Original post may be deleted";
  if (key.includes("freeze") || key.includes("suspend") || key.includes("ban")) return "Account may be unavailable";
  if (key.includes("missing") || key.includes("unavailable") || key.includes("dead")) return "Source unavailable";
  return note || source || "No source link provided";
}

export const stripFanartCreditLines = (markdown: string) =>
  markdown
    .split("\n")
    .filter((line) => !/^\s*\[(Original source|Artist profile)\]\([^)]+\)\s*$/i.test(line))
    .join("\n");

function renderFanartCreditItem(label: string, value?: string, status?: string): string {
  const url = safeExternalUrl(value);
  const note = status?.trim() ?? "";

  if (url) {
    const statusText = note ? ` <span class="fanart-link-note">(${escapeHtml(describeFanartSource(value, note))})</span>` : "";
    return `<p><a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${label}</a>${statusText}</p>`;
  }

  return `<p>${escapeHtml(label)}: ${escapeHtml(describeFanartSource(value, status))}</p>`;
}

export function renderFanartCreditLinks(post: {
  type: string;
  fanartSourceUrl?: string;
  fanartSourceStatus?: string;
  fanartArtistUrl?: string;
  fanartArtistStatus?: string;
}): string {
  if (post.type !== "fanart") return "";

  const links = [
    { label: "Original source", value: post.fanartSourceUrl, status: post.fanartSourceStatus },
    { label: "Artist profile", value: post.fanartArtistUrl, status: post.fanartArtistStatus }
  ].filter((link) => Boolean(link.value?.trim() || link.status?.trim()));

  if (!links.length) return "";

  return `<div class="post-fanart-links">${links
    .map((link) => renderFanartCreditItem(link.label, link.value, link.status))
    .join("")}</div>`;
}
