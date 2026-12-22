import { getCollection, getEntry } from "astro:content";
import { parseSectionDocument } from "./content-sections";
import { plainTitle, renderContentMarkdown } from "./markdown";

export type CharacterGroupKey = "blocky" | "cartoon";

export interface CharacterModalData {
  name: string;
  group: CharacterGroupKey;
  color: string;
  quote: string;
  ref: string;
  profileHtml: string;
}

export interface CharacterProfile extends CharacterModalData {
  icon: string;
}

export interface CharacterGroupView {
  group: CharacterGroupKey;
  title: string;
  intro: string[];
  icon: string;
  paper: string;
  inner: string;
  accent: string;
  characters: CharacterProfile[];
}

// 注意：若 Introductions code/<角色名> 存在，会优先使用其中的 HTML 片段覆盖 profiles/*.md 正文。
const introductionCodeModules = import.meta.glob<string>("../content/characters/Introductions code/*", {
  eager: true,
  query: "?raw",
  import: "default"
});

const GROUP_DEFAULTS: Record<
  CharacterGroupKey,
  { title: string; intro: string[]; order: string[]; icon: string; paper: string; inner: string; accent: string }
> = {
  blocky: {
    title: "Blockimals",
    icon: "/img/characters/group-icons/blocky.png",
    paper: "rgba(190, 232, 255, 0.92)",
    inner: "rgba(235, 250, 255, 0.96)",
    accent: "#1889c7",
    intro: [
      "Blockimals are the native residents of Voxel World.",
      "They usually have square or rectangular bodies, with designs inspired by simple blocky shapes. Despite their geometric appearance, they can still move, stretch, and react with the lively energy of classic cartoons.",
      "Through Voxel World's creation system, they may also update or redesign their appearance while keeping their identity. Meet the Blockimals who live, work, explore, and create new stories across Voxel World!"
    ],
    order: ["Blues", "Fizz", "Lockby", "Carl", "Punk", "Zippy", "Minty", "Rowdy", "Fazer", "Dex", "Glup"]
  },
  cartoon: {
    title: "Cartoons",
    icon: "/img/characters/group-icons/cartoon.png",
    paper: "rgba(255, 218, 176, 0.92)",
    inner: "rgba(255, 244, 230, 0.96)",
    accent: "#d66b12",
    intro: [
      "Cartoons are characters who have moved to Voxel World from other dimensions.",
      "Each of them brings a different art style, personality, culture, and way of life into the community.",
      "Although they are not as deeply connected to Voxel World's system as Blockimals, their creativity and enthusiasm make the world warmer, livelier, and full of unexpected moments. Meet the Cartoon residents who have chosen Voxel World as their new home!"
    ],
    order: ["Mish", "Mish Jr.", "Rushy", "Zesty", "Verde", "Wisky", "Kyle", "Mopple", "Riff"]
  }
};

const cleanImportedHtml = (value: string) =>
  value
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/\s+id=""/g, "")
    .replace(/<a\b(?![^>]*\btarget=)/gi, '<a target="_blank"')
    .replace(/<a\b(?![^>]*\brel=)/gi, '<a rel="noopener noreferrer"');

const findIntroductionHtml = (name: string) => {
  const ending = `Introductions code/${name.replace(/\.$/, "")}`;
  const entry = Object.entries(introductionCodeModules).find(([path]) => path.replaceAll("\\", "/").endsWith(ending));
  return entry?.[1];
};

const extractProfileBody = (body: string) => {
  const index = body.indexOf("## Profile");
  return index === -1 ? body : body.slice(index + "## Profile".length).trim();
};

export async function loadCharactersPageData() {
  const overviewEntry = await getEntry("characters", "overview");
  const overviewDoc = parseSectionDocument(overviewEntry?.body ?? "", "Character profiles");
  const overviewByTitle = new Map(overviewDoc.sections.map((section) => [plainTitle(section.title).toLowerCase(), section]));

  const profileEntries = await getCollection("characters", (entry) => entry.id.startsWith("profiles/"));
  const profiles: CharacterProfile[] = profileEntries.map((entry) => {
    const data = entry.data as Record<string, string | undefined>;
    const name = data.title || "Unknown";
    const group = (data.group || "blocky") as CharacterGroupKey;
    const icon = data.icon?.trim();
    const ref = data.ref?.trim();

    if (!icon || !ref) {
      throw new Error(`Character profile "${name}" must define public icon and ref paths.`);
    }

    const introductionHtml = findIntroductionHtml(name);
    return {
      name,
      group,
      quote: data.quote || "",
      color: data.color || "#2464d8",
      icon,
      ref,
      profileHtml: introductionHtml
        ? cleanImportedHtml(introductionHtml.trim())
        : renderContentMarkdown(extractProfileBody(entry.body), { headingOffset: 1 })
    };
  });

  const groups: CharacterGroupView[] = (["blocky", "cartoon"] as CharacterGroupKey[]).map((group) => {
    const base = GROUP_DEFAULTS[group];
    const override = overviewByTitle.get(group === "blocky" ? "blockimals" : "cartoons");
    return {
      group,
      title: override?.title ?? base.title,
      intro: override?.blocks ?? base.intro,
      icon: base.icon,
      paper: base.paper,
      inner: base.inner,
      accent: base.accent,
      characters: profiles
        .filter((profile) => profile.group === group)
        .sort((a, b) => base.order.indexOf(a.name) - base.order.indexOf(b.name))
    };
  });

  const modalData: CharacterModalData[] = profiles.map(({ name, group, color, quote, ref, profileHtml }) => ({
    name,
    group,
    color,
    quote,
    ref,
    profileHtml
  }));

  return {
    description: overviewEntry?.data.description || "Character introductions for Voxel World residents.",
    overviewTitle: overviewDoc.title,
    overviewIntroBlocks: overviewDoc.introBlocks,
    groups,
    modalData
  };
}
