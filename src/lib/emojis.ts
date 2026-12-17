import rawEmojis from "../data/emojis.json" with { type: "json" };
import emojiRegex from "emoji-regex";

export type CustomEmoji = {
  name: string;
  src: string;
  label?: string;
  category?: string;
};

export const EMOJI_NAME_PATTERN = /^[a-z0-9_-]{2,32}$/;
export const EMOJI_SHORTCODE_GLOBAL = /:([a-zA-Z0-9_-]{2,32}):/g;

const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

export function normalizeEmojiName(value: string): string {
  return String(value ?? "")
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/^:+|:+$/g, "")
    .replace(/[\s.]+/g, "_")
    .replace(/[^a-z0-9_-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^[_-]+|[_-]+$/g, "")
    .slice(0, 32);
}

export function isValidEmojiName(value: string): boolean {
  return EMOJI_NAME_PATTERN.test(value);
}

export function isSafeEmojiSrc(value: string): boolean {
  const trimmed = String(value ?? "").trim();
  return /^\/img\/emojis\/[^\s"'<>]+$/i.test(trimmed);
}

export function sanitizeEmojiList(items: unknown): CustomEmoji[] {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  const result: CustomEmoji[] = [];
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const name = typeof record.name === "string" ? record.name.trim().toLowerCase() : "";
    const src = typeof record.src === "string" ? record.src.trim() : "";
    if (!isValidEmojiName(name) || !isSafeEmojiSrc(src) || seen.has(name)) continue;
    seen.add(name);
    const label = typeof record.label === "string" ? record.label.trim() : "";
    const category = typeof record.category === "string" ? record.category.trim() : "";
    const entry: CustomEmoji = { name, src };
    if (label && label !== name) entry.label = label;
    if (category) entry.category = category;
    result.push(entry);
  }
  return result;
}

export const defaultCustomEmojis: CustomEmoji[] = sanitizeEmojiList(rawEmojis);

export type EmojiLookup = readonly CustomEmoji[] | ReadonlyMap<string, CustomEmoji>;

export function createEmojiMap(emojis: EmojiLookup = defaultCustomEmojis): ReadonlyMap<string, CustomEmoji> {
  if (emojis instanceof Map) return emojis;
  const map = new Map<string, CustomEmoji>();
  for (const emoji of emojis as readonly CustomEmoji[]) {
    const key = emoji.name.toLowerCase();
    if (isValidEmojiName(key) && isSafeEmojiSrc(emoji.src) && !map.has(key)) {
      map.set(key, emoji);
    }
  }
  return map;
}

export function createUnicodeEmojiMap(assets: ReadonlyMap<string, CustomEmoji> = new Map()): ReadonlyMap<string, CustomEmoji> {
  return new Map(assets);
}

export function renderEmojiImg(emoji: CustomEmoji, alt = `:${emoji.name}:`): string {
  const shortcode = `:${emoji.name}:`;
  const title = emoji.label && emoji.label !== emoji.name
    ? `${shortcode} (${emoji.label})`
    : shortcode;
  return `<img class="md-emoji" src="${escapeHtml(emoji.src)}" alt="${escapeHtml(alt)}" title="${escapeHtml(title)}" data-emoji="${escapeHtml(emoji.name)}" loading="lazy" decoding="async" draggable="false" />`;
}

export function isEmojiOnlyText(text: string, emojis: EmojiLookup = defaultCustomEmojis, unicodeAssets: ReadonlyMap<string, CustomEmoji> = new Map()): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  const map = createEmojiMap(emojis);
  const unicodeMap = createUnicodeEmojiMap(unicodeAssets);
  const knownEmojiNames = new Set([...map.keys(), ...Array.from(unicodeMap.values(), (emoji) => emoji.name)]);
  if (!map.size && !unicodeMap.size) return false;
  if (!trimmed.includes(":") && !emojiRegex().test(trimmed)) return false;
  const normalized = trimmed.replace(emojiRegex(), (matched) => unicodeMap.has(matched) ? `:${unicodeMap.get(matched)!.name}:` : matched);
  const tokens = normalized.split(/\s+/);
  if (!tokens.length || tokens.length > 12) return false;
  let count = 0;
  for (const token of tokens) {
    let cursor = 0;
    const pattern = /:([a-zA-Z0-9_-]{2,32}):/g;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(token))) {
      if (match.index !== cursor) return false;
      if (!knownEmojiNames.has(match[1].toLowerCase())) return false;
      cursor = match.index + match[0].length;
      count += 1;
      if (count > 12) return false;
    }
    if (cursor !== token.length) return false;
  }
  return count > 0;
}

export function replaceEmojisInHtml(html: string, emojis: EmojiLookup = defaultCustomEmojis, unicodeAssets: ReadonlyMap<string, CustomEmoji> = new Map()): string {
  const map = createEmojiMap(emojis);
  const unicodeMap = createUnicodeEmojiMap(unicodeAssets);
  if (!map.size && !unicodeMap.size) return html;
  const unicodePattern = emojiRegex();

  const parts = html.split(/(<code\b[^>]*>[\s\S]*?<\/code>|<pre\b[^>]*>[\s\S]*?<\/pre>|<[^>]+>)/gi);
  return parts
    .map((part, index) => {
      if (index % 2 === 1) return part;
      let rendered = part.includes(":") ? part.replace(EMOJI_SHORTCODE_GLOBAL, (full, rawName: string) => {
        const emoji = map.get(rawName.toLowerCase());
        return emoji ? renderEmojiImg(emoji) : full;
      }) : part;
      if (unicodeMap.size) rendered = rendered.replace(unicodePattern, (unicode) => {
        const emoji = unicodeMap.get(unicode);
        return emoji ? renderEmojiImg(emoji, unicode) : unicode;
      });
      return rendered;
    })
    .join("");
}
