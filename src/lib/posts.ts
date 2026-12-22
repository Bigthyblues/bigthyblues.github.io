import { getCollection } from "astro:content";
import { galleryThumbnails, galleryThumbnailVersion } from "../generated/gallery-thumbnails";
import { replaceUnicodeEmojisInHtml } from "./emojis";
import { renderFanartCreditLinks, stripFanartCreditLines } from "./fanart";
import { escapeHtml, renderPostBody } from "./markdown";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const FIZZ_MEOWING_ORIGINAL = "/img/gallery/Fizz meowing.png";
const FIZZ_MEOWING_THUMB_PREFIX = "/img/thumbs/gallery/Fizz meowing asset/";

const fizzMeowingImageSources = [
  FIZZ_MEOWING_ORIGINAL,
  ...[...galleryThumbnails]
    .filter((thumbnail) => thumbnail.startsWith(FIZZ_MEOWING_THUMB_PREFIX))
    .map((thumbnail) => thumbnail.replace("/img/thumbs/gallery/", "/img/gallery/").replace(/\.webp$/, ""))
    .sort()
];

const toKey = (value: string) => value.trim().toLowerCase();
const padTime = (value: number) => String(value).padStart(2, "0");

export const formatArchiveDate = (date: Date) =>
  `${date.getFullYear()}.${date.getMonth() + 1}.${date.getDate()}, ${padTime(date.getHours())}:${padTime(date.getMinutes())}`;

export const formatMonthName = (month: string) => MONTH_NAMES[Number(month) - 1] ?? month;

export const normalizeCharacters = (character: string | string[]) =>
  (Array.isArray(character) ? character : character.split(/[,，、/|]+/))
    .map((item) => item.trim())
    .filter(Boolean);

export const normalizeImages = (image?: string, images?: string[]) =>
  [...new Set([...(image ? [image] : []), ...(images ?? [])].map((item) => item.trim()).filter(Boolean))];

export const isEmbeddableVideo = (value?: string) =>
  Boolean(value?.includes("youtube.com/embed/") || value?.includes("player.vimeo.com/video/"));

export function thumbnailForGalleryAsset(value?: string): string | undefined {
  if (!value?.startsWith("/img/gallery/")) return value;
  const thumbnail = `${value.replace("/img/gallery/", "/img/thumbs/gallery/")}.webp`;
  return galleryThumbnails.has(thumbnail) ? `${thumbnail}?v=${galleryThumbnailVersion}` : value;
}

export interface MediaSourcePair {
  src: string;
  thumb: string;
}

export interface PostItem {
  title: string;
  titleHtml: string;
  author: string;
  characterList: string[];
  characterKeys: string[];
  characterLabel: string;
  type: "image" | "video" | "text" | "fanart";
  image?: string;
  images: MediaSourcePair[];
  randomImages?: MediaSourcePair[];
  video?: string;
  videoPoster?: string;
  isVideoEmbed: boolean;
  excerpt?: string;
  body: string;
  bodyHtml: string;
  dateISO: string;
  year: string;
  month: string;
  dateLabel: string;
}

export interface GalleryMediaItem {
  title: string;
  displayTitle: string;
  characterList: string[];
  characterKeys: string[];
  characterLabel: string;
  type: "image" | "video" | "fanart";
  image?: string;
  video?: string;
  mediaSrc: string;
  mediaThumb?: string;
  mediaKind: "image" | "video";
  fanartSourceUrl?: string;
  fanartSourceStatus?: string;
  fanartArtist?: string;
  fanartArtistUrl?: string;
  fanartArtistStatus?: string;
  isVideoEmbed: boolean;
  excerpt?: string;
  body: string;
  dateISO: string;
  year: string;
  month: string;
  monthGroup: string;
  dayGroup: string;
  dateLabel: string;
}

export interface FilterFacets {
  total: number;
  characters: Array<{ key: string; label: string; count: number }>;
  years: Array<{ value: string; count: number }>;
  months: Array<{ value: string; label: string; count: number }>;
  types: Array<{ value: string; count: number }>;
}

const formatAuthor = (value: string) => (value ? `${value.charAt(0).toUpperCase()}${value.slice(1)}` : value);

export async function loadPosts(
  entryFilter?: (entry: Awaited<ReturnType<typeof getCollection<"posts">>>[number]) => boolean
): Promise<PostItem[]> {
  const defaultFilter = (entry: Awaited<ReturnType<typeof getCollection<"posts">>>[number]) =>
    Boolean(entry.data?.date) && !entry.data?.draft;
  const entries = (await getCollection("posts", entryFilter ?? defaultFilter)).sort(
    (a, b) => b.data.date.valueOf() - a.data.date.valueOf()
  );

  return entries.map((post) => {
    const date = post.data.date;
    const characterList = normalizeCharacters(post.data.character);
    const imageList = normalizeImages(post.data.image, post.data.images);
    const postType = post.data.type;
    const bodyMarkdown = postType === "fanart" ? stripFanartCreditLines(post.body) : post.body;
    const bodyHtml = `${renderPostBody(bodyMarkdown)}${renderFanartCreditLinks({
      type: postType,
      fanartSourceUrl: post.data.fanartSourceUrl,
      fanartSourceStatus: post.data.fanartSourceStatus,
      fanartArtistUrl: post.data.fanartArtistUrl,
      fanartArtistStatus: post.data.fanartArtistStatus
    })}`;

    return {
      title: post.data.title,
      titleHtml: replaceUnicodeEmojisInHtml(escapeHtml(post.data.title)),
      author: formatAuthor(post.data.author),
      characterList,
      characterKeys: characterList.map(toKey),
      characterLabel: characterList.join(", "),
      type: postType,
      image: imageList[0],
      images: imageList.map((src) => ({ src, thumb: thumbnailForGalleryAsset(src) ?? src })),
      randomImages:
        imageList[0] === FIZZ_MEOWING_ORIGINAL
          ? fizzMeowingImageSources.map((src) => ({ src, thumb: thumbnailForGalleryAsset(src) ?? src }))
          : undefined,
      video: post.data.video,
      videoPoster: thumbnailForGalleryAsset(imageList[0]) ?? thumbnailForGalleryAsset(post.data.video) ?? imageList[0],
      isVideoEmbed: isEmbeddableVideo(post.data.video),
      excerpt: post.data.excerpt,
      body: post.body,
      bodyHtml,
      dateISO: date.toISOString(),
      year: String(date.getFullYear()),
      month: String(date.getMonth() + 1),
      dateLabel: formatArchiveDate(date)
    };
  });
}

export async function loadGalleryMedia(): Promise<{
  items: GalleryMediaItem[];
  groups: Array<{ key: string; label: string }>;
}> {
  const sourcePosts = (
    await getCollection(
      "posts",
      (entry) =>
        Boolean(entry.data?.date) &&
        !entry.data?.draft &&
        Boolean(entry.data?.image || entry.data?.images?.length || entry.data?.video)
    )
  ).sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());

  const items: GalleryMediaItem[] = sourcePosts.flatMap((post): GalleryMediaItem[] => {
    const date = post.data.date;
    const characterList = normalizeCharacters(post.data.character);
    const imageList = normalizeImages(post.data.image, post.data.images);
    const imageCharacters = post.data.imageCharacters ?? [];
    const monthGroup = `${date.getFullYear()}.${date.getMonth() + 1}`;

    const characterMetaForMedia = (index: number) => {
      const override = imageCharacters[index]?.trim();
      const mediaCharacters = override && override !== "*" ? normalizeCharacters(override) : characterList;
      return {
        characterList: mediaCharacters,
        characterKeys: mediaCharacters.map(toKey),
        characterLabel: mediaCharacters.join(", ")
      };
    };

    const shared = {
      title: post.data.title,
      displayTitle: post.data.title,
      fanartSourceUrl: post.data.fanartSourceUrl,
      fanartSourceStatus: post.data.fanartSourceStatus,
      fanartArtist: post.data.fanartArtist,
      fanartArtistUrl: post.data.fanartArtistUrl,
      fanartArtistStatus: post.data.fanartArtistStatus,
      excerpt: post.data.excerpt,
      body: post.body,
      dateISO: date.toISOString(),
      year: String(date.getFullYear()),
      month: String(date.getMonth() + 1),
      monthGroup,
      dayGroup: `${date.getFullYear()}.${date.getMonth() + 1}.${date.getDate()}`,
      dateLabel: formatArchiveDate(date)
    };

    if (post.data.video) {
      return [
        {
          ...shared,
          ...characterMetaForMedia(0),
          type: "video",
          image: imageList[0],
          video: post.data.video,
          mediaSrc: post.data.video,
          mediaThumb: thumbnailForGalleryAsset(imageList[0]) ?? thumbnailForGalleryAsset(post.data.video),
          mediaKind: "video",
          isVideoEmbed: isEmbeddableVideo(post.data.video)
        }
      ];
    }

    const type = post.data.type === "fanart" ? "fanart" : "image";
    return imageList.map((image, index) => ({
      ...shared,
      ...characterMetaForMedia(index),
      type,
      image,
      video: undefined,
      mediaSrc: image,
      mediaThumb: thumbnailForGalleryAsset(image),
      mediaKind: "image",
      isVideoEmbed: false
    }));
  });

  const groups = [...new Set(items.map((item) => item.monthGroup))].map((group) => ({ key: group, label: group }));
  return { items, groups };
}

export function buildFilterFacets(
  items: Array<{ characterList: string[]; type: string; year: string; month: string }>,
  typeOrder: string[]
): FilterFacets {
  const characterMap = new Map<string, string>();
  const characterCounts = new Map<string, number>();
  const yearCounts = new Map<string, number>();
  const monthCounts = new Map<string, number>();
  const typeCounts = new Map<string, number>();

  for (const item of items) {
    yearCounts.set(item.year, (yearCounts.get(item.year) ?? 0) + 1);
    monthCounts.set(item.month, (monthCounts.get(item.month) ?? 0) + 1);
    typeCounts.set(item.type, (typeCounts.get(item.type) ?? 0) + 1);
    for (const character of item.characterList) {
      const key = toKey(character);
      if (!characterMap.has(key)) characterMap.set(key, character);
      characterCounts.set(key, (characterCounts.get(key) ?? 0) + 1);
    }
  }

  const characters = [...characterMap.entries()]
    .map(([key, label]) => ({ key, label, count: characterCounts.get(key) ?? 0 }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  characters.push({ key: "other", label: "Other", count: 0 });

  const years = [...yearCounts.entries()]
    .sort((a, b) => Number(b[0]) - Number(a[0]))
    .map(([value, count]) => ({ value, count }));

  const months = [...monthCounts.entries()]
    .sort((a, b) => Number(b[0]) - Number(a[0]))
    .map(([value, count]) => ({ value, label: formatMonthName(value), count }));

  const types = typeOrder.map((value) => ({ value, count: typeCounts.get(value) ?? 0 }));

  return { total: items.length, characters, years, months, types };
}
