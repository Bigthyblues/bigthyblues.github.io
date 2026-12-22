export interface MarkdownSection {
  title: string;
  lines: string[];
  blocks: string[];
}

export interface ParsedSectionDocument {
  title: string;
  leadBlocks: string[];
  introBlocks: string[];
  sections: MarkdownSection[];
}

const splitBlocks = (lines: string[]) =>
  lines
    .join("\n")
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

export function parseSectionDocument(markdownBody: string, fallbackTitle: string): ParsedSectionDocument {
  const lines = markdownBody.replace(/\r\n?/g, "\n").trim().split("\n");
  const titleIndex = lines.findIndex((line) => line.startsWith("# ") && line.replace(/^#\s*/, "").trim());
  const firstSectionIndex = lines.findIndex((line) => line.startsWith("## "));

  const title = titleIndex === -1 ? fallbackTitle : lines[titleIndex].replace(/^#\s+/, "");
  const leadBlocks = splitBlocks(lines.slice(0, titleIndex === -1 ? 0 : titleIndex)).filter((block) => !/^#\s*$/.test(block));
  const introStart = titleIndex === -1 ? 0 : titleIndex + 1;
  const introEnd = firstSectionIndex === -1 ? undefined : firstSectionIndex;
  const introBlocks = splitBlocks(lines.slice(introStart, introEnd));

  const sections: MarkdownSection[] = [];
  let activeTitle = "";
  let activeLines: string[] = [];

  if (firstSectionIndex !== -1) {
    for (const line of lines.slice(firstSectionIndex)) {
      if (line.startsWith("## ")) {
        if (activeTitle) {
          sections.push({
            title: activeTitle,
            lines: activeLines,
            blocks: splitBlocks(activeLines)
          });
        }
        activeTitle = line.replace(/^##\s+/, "");
        activeLines = [];
      } else {
        activeLines.push(line);
      }
    }
    if (activeTitle) {
      sections.push({
        title: activeTitle,
        lines: activeLines,
        blocks: splitBlocks(activeLines)
      });
    }
  }

  return { title, leadBlocks, introBlocks, sections };
}
