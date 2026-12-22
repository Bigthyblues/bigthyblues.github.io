import { createEmojiMap, isEmojiOnlyText, replaceEmojisInHtml, type EmojiLookup } from "./emojis";

export const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

export const safeMarkdownUrl = (value: string) => {
  const trimmed = value.trim();
  return /^(https?:\/\/|mailto:|\/|#)/i.test(trimmed) ? trimmed : "";
};

export const plainTitle = (value: string) =>
  value
    .replace(/\[(?:color|bg|hex|size)=[^\]]+\]|\[\/(?:color|bg|hex|size)\]/g, "")
    .replace(/\[(?:center|mark|del|box)\]|\[\/(?:center|mark|del|box)\]/g, "")
    .replace(/\*\*/g, "")
    .trim();

export const titleId = (prefix: string, value: string) =>
  `${prefix}-${plainTitle(value).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section"}`;

export const isFencedCodeBlock = (block: string) => /^\s*(`{3,}|~{3,})/.test(block);

export function renderInlineMarkdown(value: string, emojis?: EmojiLookup): string {
  const codeSpans: string[] = [];
  let html = escapeHtml(value).replace(/`([^`\r\n]+?)`/g, (_match, code: string) => {
    const token = `\u0000CODE${codeSpans.length}\u0000`;
    codeSpans.push(`<code>${code}</code>`);
    return token;
  });

  html = html.replace(/\[color:(#[0-9a-fA-F]{3,8}|[a-zA-Z]+)\]\{(.*?)\}/g, '<span style="color:$1">$2</span>');
  html = html.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/~~(.*?)~~/g, "<del>$1</del>");
  html = html.replace(/\*(.*?)\*/g, "<em>$1</em>");
  html = html.replace(/\[hex=(#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}))\]([\s\S]*?)\[\/hex\]/g, '<span class="md-hex" style="color: $1;">$2</span>');
  html = html.replace(/\[bg=(#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}))\]([\s\S]*?)\[\/bg\]/g, '<span class="md-bg-custom" style="background-color: $1;">$2</span>');
  html = html.replace(/\[bg=([a-z0-9-]+)\]([\s\S]*?)\[\/bg\]/g, '<span class="md-bg md-bg-$1">$2</span>');
  html = html.replace(/\[color=([a-z0-9-]+)\]([\s\S]*?)\[\/color\]/g, '<span class="md-color md-color-$1">$2</span>');
  html = html.replace(/\[size=(small|large|xl)\]([\s\S]*?)\[\/size\]/g, '<span class="md-size-$1">$2</span>');
  html = html.replace(/\[center\]([\s\S]*?)\[\/center\]/g, '<span class="md-center">$1</span>');
  html = html.replace(/\[mark\]([\s\S]*?)\[\/mark\]/g, '<span class="md-mark">$1</span>');
  html = html.replace(/\[del\]([\s\S]*?)\[\/del\]/g, "<del>$1</del>");
  html = html.replace(/\[box\]([\s\S]*?)\[\/box\]/g, '<span class="md-box">$1</span>');
  html = html.replace(/!\[(.*?)\]\((.*?)\)/g, '<img src="$2" alt="$1" loading="lazy" decoding="async" data-image-component="manual" />');
  html = html.replace(/\[(.*?)\]\((.*?)\)/g, (_match, label: string, url: string) => {
    const safeUrl = safeMarkdownUrl(url);
    return safeUrl
      ? `<a href="${escapeHtml(safeUrl)}">${label}</a>`
      : `<span class="fanart-link-label">${label}</span>: <span class="fanart-link-note">${escapeHtml(url)}</span>`;
  });

  html = replaceEmojisInHtml(html, emojis);
  if (codeSpans.length) {
    html = html.replace(/\u0000CODE(\d+)\u0000/g, (_match, index: string) => codeSpans[Number(index)] ?? "");
  }
  return html;
}

const splitTableRow = (line: string) => {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, "|"));
};

const getTableAlignments = (line: string) => {
  const cells = splitTableRow(line);
  if (!cells.length || cells.some((cell) => !/^:?-{3,}:?$/.test(cell))) return null;
  return cells.map((cell) => (cell.startsWith(":") && cell.endsWith(":") ? "center" : cell.endsWith(":") ? "right" : "left"));
};

export function renderPostBody(markdown: string, emojis?: EmojiLookup): string {
  const emojiMap = createEmojiMap(emojis);
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const html: string[] = [];

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const fence = line.match(/^\s*(`{3,}|~{3,})\s*([^\s`~]+)?\s*$/);

    if (fence) {
      const marker = fence[1][0];
      const minLength = fence[1].length;
      const language = fence[2]?.trim() ?? "";
      const codeLines: string[] = [];
      const closingFence = new RegExp(`^\\s*${marker}{${minLength},}\\s*$`);

      index += 1;
      while (index < lines.length && !closingFence.test(lines[index])) {
        codeLines.push(lines[index]);
        index += 1;
      }

      const languageAttr = language ? ` data-language="${escapeHtml(language)}"` : "";
      html.push(`<div class="md-code-block"${languageAttr}><pre tabindex="0"><code>${escapeHtml(codeLines.join("\n"))}</code></pre></div>`);
      continue;
    }

    const alignments = index + 1 < lines.length && line.includes("|") ? getTableAlignments(lines[index + 1]) : null;
    if (alignments) {
      const headers = splitTableRow(line);
      const columnCount = headers.length;
      const bodyRows: string[][] = [];
      index += 2;
      while (index < lines.length && lines[index].trim() && lines[index].includes("|")) {
        bodyRows.push(splitTableRow(lines[index]));
        index += 1;
      }
      index -= 1;

      const renderCell = (cell: string, cellIndex: number, tag: "th" | "td") =>
        `<${tag} class="md-table-align-${alignments[cellIndex] ?? "left"}">${renderInlineMarkdown(cell ?? "", emojiMap)}</${tag}>`;
      const headerHtml = headers.map((cell, cellIndex) => renderCell(cell, cellIndex, "th")).join("");
      const rowsHtml = bodyRows
        .map((row) => `<tr>${Array.from({ length: columnCount }, (_, cellIndex) => renderCell(row[cellIndex] ?? "", cellIndex, "td")).join("")}</tr>`)
        .join("");

      html.push(`<div class="md-table-scroll" tabindex="0"><table><thead><tr>${headerHtml}</tr></thead>${rowsHtml ? `<tbody>${rowsHtml}</tbody>` : ""}</table></div>`);
      continue;
    }

    if (line.startsWith("### ")) html.push(`<h5>${renderInlineMarkdown(line.slice(4), emojiMap)}</h5>`);
    else if (line.startsWith("## ")) html.push(`<h4>${renderInlineMarkdown(line.slice(3), emojiMap)}</h4>`);
    else if (line.startsWith("# ")) html.push(`<h3>${renderInlineMarkdown(line.slice(2), emojiMap)}</h3>`);
    else if (line.startsWith("> ")) html.push(`<blockquote>${renderInlineMarkdown(line.slice(2), emojiMap)}</blockquote>`);
    else if (line.startsWith("- ")) html.push(`<p>&bull; ${renderInlineMarkdown(line.slice(2), emojiMap)}</p>`);
    else if (line.trim() !== "") {
      const paragraphClass = isEmojiOnlyText(line, emojiMap) ? ' class="md-emoji-only"' : "";
      html.push(`<p${paragraphClass}>${renderInlineMarkdown(line, emojiMap)}</p>`);
    }
  }

  return html.join("");
}

const getHtmlAttribute = (tag: string, name: string) => {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*(["'])(.*?)\\1`, "i"));
  return match?.[2]?.trim() ?? "";
};

const renderFriendButton = (line: string) => {
  const match = line.trim().match(/^<a\b([^>]*)>\s*<img\b([^>]*)\/?\s*>\s*<\/a>$/i);
  if (!match) return "";

  const href = getHtmlAttribute(match[1], "href");
  const src = getHtmlAttribute(match[2], "src");
  const alt = getHtmlAttribute(match[2], "alt") || "Friend's website";
  if (!/^https?:\/\//i.test(href) || !/^(?:https?:\/\/|\/)/i.test(src)) return "";

  return `<a class="about-friend-button" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer"><img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async" /></a>`;
};

export interface ContentBlockOptions {
  imageFigureClass?: string;
  allowFriendButtons?: boolean;
  headingOffset?: number;
}

export function renderContentBlock(block: string, options: ContentBlockOptions = {}): string {
  const { imageFigureClass = "about-image-frame", allowFriendButtons = false, headingOffset = 0 } = options;
  const trimmed = block.trim();
  if (!trimmed || trimmed.startsWith("<!--")) return "";

  const rawLines = trimmed.split("\n");
  const lines = rawLines.filter((line) => Boolean(line.trim()) && !line.trim().startsWith("<!--"));
  if (!lines.length) return "";

  if (allowFriendButtons) {
    const siteButtons = lines.map(renderFriendButton);
    if (siteButtons.every(Boolean)) {
      return `<div class="about-friend-buttons">${siteButtons.join("")}</div>`;
    }
  }

  const fence = rawLines[0].match(/^\s*(`{3,}|~{3,})\s*([^\s`~]+)?\s*$/);
  if (fence) {
    const marker = fence[1][0];
    const minLength = fence[1].length;
    const language = fence[2]?.trim() ?? "";
    const closingFence = new RegExp(`^\\s*${marker}{${minLength},}\\s*$`);
    const closingIndex = rawLines.findIndex((line, index) => index > 0 && closingFence.test(line));
    const codeLines = rawLines.slice(1, closingIndex === -1 ? undefined : closingIndex);
    const languageAttr = language ? ` data-language="${escapeHtml(language)}"` : "";
    return `<div class="md-code-block"${languageAttr}><pre tabindex="0"><code>${escapeHtml(codeLines.join("\n"))}</code></pre></div>`;
  }

  if (lines.length === 1) {
    const single = lines[0].trim();
    if (single.startsWith("### ")) {
      const tag = headingOffset > 0 ? "h4" : "h3";
      return `<${tag}>${renderInlineMarkdown(single.slice(4))}</${tag}>`;
    }
    if (single.startsWith("## ")) {
      return `<h3>${renderInlineMarkdown(single.slice(3))}</h3>`;
    }
    if (single.startsWith("# ")) {
      return "";
    }
    if (single.startsWith("> ")) {
      return `<blockquote>${renderInlineMarkdown(single.replace(/^>\s*/, ""))}</blockquote>`;
    }
    const imageMatch = single.match(/^!\[(.*?)\]\((.*?)\)$/);
    if (imageMatch) {
      return `<figure class="${escapeHtml(imageFigureClass)}"><img src="${escapeHtml(imageMatch[2])}" alt="${escapeHtml(imageMatch[1])}" loading="lazy" decoding="async" /></figure>`;
    }
  }

  if (lines.every((line) => line.trim().startsWith("- "))) {
    return `<ul>${lines.map((line) => `<li>${renderInlineMarkdown(line.trim().slice(2))}</li>`).join("")}</ul>`;
  }

  const joined = lines.join(" ");
  const paragraphClass = isEmojiOnlyText(joined) ? ' class="md-emoji-only"' : "";
  return `<p${paragraphClass}>${renderInlineMarkdown(joined)}</p>`;
}

export function renderContentMarkdown(markdown: string, options: ContentBlockOptions = {}): string {
  return markdown
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((block) => renderContentBlock(block, options))
    .filter(Boolean)
    .join("");
}
