import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { LIBRARY_VERSION } from "./version.js";

const BIBLE_FOLDERS = ["people", "ships", "battles", "places"];

/** Retired Book 1 title exports in manuscript root; not in the story contest. */
const RETIRED_LOOSE_MANUSCRIPT = /^Lone Star Sails_/i;

/**
 * Newest loose `.epub` or `.docx` directly in `bookN/manuscript/` (no subfolders).
 *
 * @param {string} checkoutDir
 * @param {string} book
 * @returns {{ rel: string, mtime: number, isEpub: boolean } | null}
 */
function pickLooseManuscriptStory(checkoutDir, book) {
  const dir = path.join(checkoutDir, book, "manuscript");
  if (!fs.existsSync(dir)) {
    return null;
  }
  /** @type {{ mtime: number, rel: string, isEpub: boolean }[]} */
  const candidates = [];
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) {
      continue;
    }
    if (RETIRED_LOOSE_MANUSCRIPT.test(name)) {
      continue;
    }
    const lower = name.toLowerCase();
    if (lower.endsWith(".txt")) {
      continue;
    }
    if (lower.endsWith(".epub") || lower.endsWith(".docx")) {
      candidates.push({
        mtime: st.mtimeMs,
        rel: `${book}/manuscript/${name}`,
        isEpub: lower.endsWith(".epub"),
      });
    }
  }
  if (candidates.length === 0) {
    return null;
  }
  candidates.sort((a, b) => b.mtime - a.mtime);
  return candidates[0];
}

/**
 * @param {string} checkoutDir
 * @returns {string[]}
 */
function listStoryEpubPaths(checkoutDir) {
  /** @type {string[]} */
  const paths = [];
  for (const book of ["book1", "book2", "book3"]) {
    const pick = pickLooseManuscriptStory(checkoutDir, book);
    if (pick?.isEpub) {
      paths.push(pick.rel);
    }
  }
  return paths;
}

/**
 * Book 1 story epub for index metadata (Atticus export).
 *
 * @param {string} checkoutDir
 */
export function findStoryEpubPath(checkoutDir) {
  const pick = pickLooseManuscriptStory(checkoutDir, "book1");
  return pick?.isEpub ? pick.rel : null;
}

/**
 * @param {string} group
 * @param {string} relPath
 */
function groupForPath(group, relPath) {
  if (relPath.includes("/kickstarter/")) {
    return "kickstarter";
  }
  if (relPath.startsWith("series/conversations/")) {
    return "conversations";
  }
  return group;
}

/**
 * @param {string} checkoutDir
 * @param {string} relPath
 */
export function extractPath(checkoutDir, relPath) {
  const full = path.join(checkoutDir, relPath);
  if (!fs.existsSync(full)) {
    return [];
  }
  const lower = relPath.toLowerCase();
  if (lower.endsWith(".md")) {
    return extractMarkdownFile(relPath, fs.readFileSync(full, "utf8"));
  }
  if (lower.endsWith(".epub")) {
    return extractEpubFile(checkoutDir, relPath, full);
  }
  if (lower.endsWith(".docx")) {
    throw new Error(
      "lib/search extractPath: docx export is not supported yet; drop an epub in manuscript/"
    );
  }
  return [];
}

/**
 * @param {string} relPath
 * @param {string} content
 */
function extractMarkdownFile(relPath, content) {
  const base = path.basename(relPath, ".md");
  if (base === "INDEX") {
    return [];
  }
  const referencesReadme =
    base === "README" && relPath.startsWith("series/references/");
  if (base === "README" && !referencesReadme) {
    return [];
  }
  let kind = "passage";
  let group = "other";
  if (relPath.startsWith("series/bible/people/")) {
    kind = "entity";
    group = "primary";
  } else if (relPath.startsWith("series/bible/ships/")) {
    kind = "entity";
    group = "primary";
  } else if (relPath.startsWith("series/bible/battles/")) {
    kind = "entity";
    group = "primary";
  } else if (relPath.startsWith("series/bible/places/")) {
    kind = "entity";
    group = "primary";
  } else if (relPath.startsWith("series/references/")) {
    kind = "passage";
    group = "primary";
  }
  group = groupForPath(group, relPath);
  const title = content.match(/^#\s+(.+)/m)?.[1]?.trim() ?? base;
  return [
    {
      id: `md:${relPath}`,
      kind,
      group,
      path: relPath,
      title,
      text: content,
      order: 0,
    },
  ];
}

/**
 * @param {string} checkoutDir
 * @param {string} relPath
 * @param {string} full
 */
function extractEpubFile(checkoutDir, relPath, full) {
  const tmp = fs.mkdtempSync(path.join(checkoutDir, ".search-unpack-"));
  try {
    const r = spawnSync("unzip", ["-q", "-o", full, "-d", tmp], {
      encoding: "utf8",
    });
    if (r.status !== 0) {
      throw new Error(`lib/search extract: unzip failed for ${relPath}: ${r.stderr}`);
    }
    const opf = findOpf(tmp);
    const { spine, hrefById, titlesByHref } = parseSpineAndToc(tmp, opf);
    /** @type {object[]} */
    const records = [];
    let order = 0;
    for (const item of spine) {
      const href = hrefById[item.id];
      if (!href) {
        continue;
      }
      const title = titlesByHref[href] ?? item.title ?? href;
      const xhtmlPath = path.join(path.dirname(opf), href);
      const raw = fs.readFileSync(xhtmlPath, "utf8");
      const chapterFileId = path.basename(href, path.extname(href));
      const isEndnotes = /endnotes/i.test(title);
      const chapterKind = isEndnotes ? "endnote" : "chapter";
      records.push({
        id: `epub:${relPath}:${chapterFileId}:title`,
        kind: chapterKind,
        group: "primary",
        path: relPath,
        title,
        text: title,
        order: order++,
        chapterFileId,
      });
      const paragraphs = splitParagraphs(raw);
      let pIndex = 0;
      for (const para of paragraphs) {
        if (!para.trim()) {
          continue;
        }
        records.push({
          id: `epub:${relPath}:${chapterFileId}:p${pIndex}`,
          kind: isEndnotes ? "endnote" : "passage",
          group: "primary",
          path: relPath,
          title,
          text: para,
          order: order++,
          chapterFileId,
          paragraphIndex: pIndex,
        });
        pIndex += 1;
      }
    }
    return records;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/**
 * @param {string} root
 */
function findOpf(root) {
  const containers = path.join(root, "META-INF", "container.xml");
  const xml = fs.readFileSync(containers, "utf8");
  const m = xml.match(/full-path="([^"]+\.opf)"/i);
  if (!m) {
    throw new Error("lib/search extract: OPF not found in container.xml");
  }
  return path.join(root, m[1]);
}

/**
 * @param {string} root
 * @param {string} opfPath
 */
function parseSpineAndToc(root, opfPath) {
  const opf = fs.readFileSync(opfPath, "utf8");
  const opfDir = path.dirname(opfPath);
  const hrefById = {};
  for (const m of opf.matchAll(/<item[^>]*\bid="([^"]+)"[^>]*\bhref="([^"]+)"/gi)) {
    hrefById[m[1]] = m[2];
  }
  for (const m of opf.matchAll(/<item[^>]*\bhref="([^"]+)"[^>]*\bid="([^"]+)"/gi)) {
    hrefById[m[2]] = m[1];
  }
  const spineIds = [...opf.matchAll(/<itemref[^>]*\bidref="([^"]+)"/gi)].map((m) => m[1]);
  const titlesByHref = {};
  const tocPath = path.join(opfDir, "toc.xhtml");
  if (fs.existsSync(tocPath)) {
    Object.assign(titlesByHref, titlesFromTocXhtml(fs.readFileSync(tocPath, "utf8")));
  }
  Object.assign(titlesByHref, titlesFromTocNcx(opf, opfDir, root));
  const spine = spineIds.map((id) => ({
    id,
    title: titlesByHref[hrefById[id]] ?? "",
  }));
  return { spine, hrefById, titlesByHref };
}

/**
 * @param {string} toc
 */
function titlesFromTocXhtml(toc) {
  const titlesByHref = {};
  for (const m of toc.matchAll(/<a[^>]*\bhref="([^"#]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    const href = m[1].trim();
    const text = stripTags(m[2]).replace(/\s+/g, " ").trim();
    if (!href || !text) {
      continue;
    }
    if (!titlesByHref[href] || text.length > titlesByHref[href].length) {
      titlesByHref[href] = text;
    }
  }
  return titlesByHref;
}

/**
 * @param {string} opf
 * @param {string} opfDir
 * @param {string} root
 */
function titlesFromTocNcx(opf, opfDir, root) {
  const titlesByHref = {};
  const ncxHref = [...opf.matchAll(
    /<item[^>]*\bhref="([^"]+)"[^>]*media-type="application\/x-dtbncx\+xml"/gi
  )][0]?.[1];
  if (!ncxHref) {
    return titlesByHref;
  }
  const ncxPath = path.join(opfDir, ncxHref);
  if (!fs.existsSync(ncxPath)) {
    return titlesByHref;
  }
  const ncx = fs.readFileSync(ncxPath, "utf8");
  for (const m of ncx.matchAll(
    /<navLabel>\s*<text>([^<]*)<\/text>[\s\S]*?<content\s+src="([^"]+)"/gi
  )) {
    const text = m[1].trim();
    const href = m[2].trim();
    if (href && text) {
      titlesByHref[href] = text;
    }
  }
  return titlesByHref;
}

/**
 * @param {string} html
 */
function splitParagraphs(html) {
  const parts = html.split(/(?=<p[\s>])/i);
  const out = [];
  for (const part of parts) {
    if (!/^<p\b/i.test(part)) {
      continue;
    }
    out.push(stripTags(part));
  }
  return out;
}

/**
 * @param {string} html
 */
function stripTags(html) {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x2019;/g, "'")
    .replace(/&#x201C;|&#x201D;/g, '"')
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * @param {string} checkoutDir
 */
export function extractCheckout(checkoutDir) {
  /** @type {object[]} */
  const records = [];
  const storyPaths = listStoryEpubPaths(checkoutDir);
  let storyFile = null;
  for (const storyRel of storyPaths) {
    const full = path.join(checkoutDir, storyRel);
    const entry = { path: storyRel, mtime: fs.statSync(full).mtimeMs };
    if (!storyFile && storyRel.startsWith("book1/")) {
      storyFile = entry;
    }
    records.push(...extractPath(checkoutDir, storyRel));
  }
  if (!storyFile && storyPaths[0]) {
    const full = path.join(checkoutDir, storyPaths[0]);
    storyFile = { path: storyPaths[0], mtime: fs.statSync(full).mtimeMs };
  }

  for (const folder of BIBLE_FOLDERS) {
    const dir = path.join(checkoutDir, "series", "bible", folder);
    if (!fs.existsSync(dir)) {
      continue;
    }
    walkMd(checkoutDir, dir, (rel) => {
      if (rel.includes("story-arcs")) {
        return;
      }
      records.push(...extractPath(checkoutDir, rel));
    });
  }

  walkOptional(checkoutDir, "series/conversations", (rel) => {
    records.push(...extractPath(checkoutDir, rel));
  });
  walkOptional(checkoutDir, "series/references", (rel) => {
    records.push(...extractPath(checkoutDir, rel));
  });
  for (const book of ["book1", "book2", "book3"]) {
    walkOptional(checkoutDir, `${book}/kickstarter`, (rel) => {
      records.push(...extractPath(checkoutDir, rel));
    });
  }

  return {
    libraryVersion: LIBRARY_VERSION,
    builtAt: new Date().toISOString(),
    builtBy: "extract",
    storyFile,
    records,
  };
}

/**
 * @param {string} checkoutDir
 * @param {string} dir
 * @param {(rel: string) => void} fn
 */
function walkMd(checkoutDir, dir, fn) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkMd(checkoutDir, full, fn);
    } else if (entry.name.endsWith(".md")) {
      const rel = path.relative(checkoutDir, full).replace(/\\/g, "/");
      fn(rel);
    }
  }
}

/**
 * @param {string} checkoutDir
 * @param {string} sub
 * @param {(rel: string) => void} fn
 */
function walkOptional(checkoutDir, sub, fn) {
  const dir = path.join(checkoutDir, sub);
  if (!fs.existsSync(dir)) {
    return;
  }
  walkMd(checkoutDir, dir, fn);
}