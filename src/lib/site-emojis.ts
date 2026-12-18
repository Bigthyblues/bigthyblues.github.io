import emojiRegex from "emoji-regex";
import {
  defaultCustomEmojis,
  isEmojiOnlyText as isEmojiOnlyTextBase,
  replaceEmojisInHtml as replaceEmojisInHtmlBase,
  type CustomEmoji,
  type EmojiLookup
} from "./emojis.ts";

const unicodeEmojiAssets = (() => {
  try {
    return import.meta.glob<string>("../assets/emojis/unicode/*.{png,webp,gif}", { eager: true, query: "?url", import: "default" });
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

export function replaceEmojisInHtml(html: string, emojis: EmojiLookup = defaultCustomEmojis): string {
  return replaceEmojisInHtmlBase(html, emojis, unicodeEmojiMap);
}

export function replaceUnicodeEmojisInHtml(html: string): string {
  return replaceEmojisInHtmlBase(html, [], unicodeEmojiMap);
}

export function isEmojiOnlyText(text: string, emojis: EmojiLookup = defaultCustomEmojis): boolean {
  return isEmojiOnlyTextBase(text, emojis);
}
