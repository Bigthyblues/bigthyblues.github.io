import emojiRegex from "emoji-regex";
import rawEmojis from "../data/emojis.json" with { type: "json" };

export type CustomEmoji = {
  name: string;
  src: string;
  label?: string;
  category?: string;
};

export type EmojiLookup = readonly CustomEmoji[] | ReadonlyMap<string, CustomEmoji>;

export const EMOJI_NAME_PATTERN = /^[a-z0-9_-]{2,32}$/;
export const EMOJI_SHORTCODE_GLOBAL = /:([a-zA-Z0-9_-]{2,32}):/g;

const escapeAttr = (value: string) =>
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
  return /^\/img\/emojis\/[^\s"'<>]+$/i.test(String(value ?? "").trim());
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

const unicodeEmojiAssets = (() => {
  try {
    return import.meta.glob<string>("../assets/emojis/unicode/*.{png,webp,gif}", {
      eager: true,
      query: "?url",
      import: "default"
    });
  } catch {
    return {};
  }
})();

const unicodeEmojiMap = new Map<string, CustomEmoji>();
for (const [assetPath, src] of Object.entries(unicodeEmojiAssets)) {
  const filename = assetPath.split("/").pop() ?? "";
  const match = filename.match(/^([a-f0-9]+(?:-[a-f0-9]+)*)\.(?:png|webp|gif)$/i);
  if (!match) continue;

  const codepoints = match[1].split("-").map((value) => Number.parseInt(value, 16));
  if (codepoints.some((value) => !Number.isFinite(value) || value > 0x10ffff)) continue;

  const unicode = String.fromCodePoint(...codepoints);
  if (!emojiRegex().test(unicode) || unicodeEmojiMap.has(unicode)) continue;

  unicodeEmojiMap.set(unicode, {
    name: `unicode_${match[1].toLowerCase().replaceAll("-", "_")}`,
    src
  });
}

function renderEmojiImg(emoji: CustomEmoji, alt = `:${emoji.name}:`, className = "md-emoji"): string {
  return `<img class="${escapeAttr(className)}" src="${escapeAttr(emoji.src)}" alt="${escapeAttr(alt)}" data-emoji="${escapeAttr(emoji.name)}" loading="lazy" decoding="async" draggable="false" />`;
}

export function isEmojiOnlyText(text: string, emojis: EmojiLookup = defaultCustomEmojis): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;

  const map = createEmojiMap(emojis);
  if (!map.size || !trimmed.includes(":")) return false;

  const tokens = trimmed.split(/\s+/);
  if (!tokens.length || tokens.length > 12) return false;

  let count = 0;
  for (const token of tokens) {
    let cursor = 0;
    const pattern = /:([a-zA-Z0-9_-]{2,32}):/g;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(token))) {
      if (match.index !== cursor) return false;
      if (!map.has(match[1].toLowerCase())) return false;
      cursor = match.index + match[0].length;
      count += 1;
      if (count > 12) return false;
    }
    if (cursor !== token.length) return false;
  }

  return count > 0;
}

function replaceEmojisInternal(
  html: string,
  emojis: EmojiLookup,
  unicodeAssets: ReadonlyMap<string, CustomEmoji>
): string {
  const map = createEmojiMap(emojis);
  if (!map.size && !unicodeAssets.size) return html;

  const unicodePattern = emojiRegex();
  const parts = html.split(/(<code\b[^>]*>[\s\S]*?<\/code>|<pre\b[^>]*>[\s\S]*?<\/pre>|<[^>]+>)/gi);

  return parts
    .map((part, index) => {
      if (index % 2 === 1) return part;
      let rendered = part.includes(":")
        ? part.replace(EMOJI_SHORTCODE_GLOBAL, (full, rawName: string) => {
            const emoji = map.get(rawName.toLowerCase());
            return emoji ? renderEmojiImg(emoji) : full;
          })
        : part;

      if (unicodeAssets.size) {
        rendered = rendered.replace(unicodePattern, (unicode) => {
          const emoji = unicodeAssets.get(unicode);
          return emoji ? renderEmojiImg(emoji, unicode, "md-emoji md-unicode-emoji") : unicode;
        });
      }

      return rendered;
    })
    .join("");
}

export function replaceEmojisInHtml(html: string, emojis: EmojiLookup = defaultCustomEmojis): string {
  return replaceEmojisInternal(html, emojis, unicodeEmojiMap);
}

export function replaceUnicodeEmojisInHtml(html: string): string {
  return replaceEmojisInternal(html, [], unicodeEmojiMap);
}
