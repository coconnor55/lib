import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { extractCheckout, findStoryEpubPath, extractPath } from "./extract.js";
import { filterIndexedPaths } from "./paths.js";
import { updateIndex } from "./update.js";
import { LIBRARY_VERSION } from "./version.js";

/**
 * @param {string} rel
 * @param {string} book
 */
export function isLooseManuscriptFile(rel, book) {
  const prefix = `${book}/manuscript/`;
  const normalized = rel.replace(/\\/g, "/");
  if (!normalized.startsWith(prefix)) {
    return false;
  }
  const tail = normalized.slice(prefix.length);
  if (!tail || tail.includes("/")) {
    return false;
  }
  const lower = tail.toLowerCase();
  return lower.endsWith(".epub") || lower.endsWith(".docx");
}

/**
 * @param {object} index
 * @param {string} book
 * @param {string | null} keepPath
 */
export function dropLooseManuscriptRecords(index, book, keepPath) {
  return {
    ...index,
    records: index.records.filter((r) => {
      if (!isLooseManuscriptFile(r.path, book)) {
        return true;
      }
      return keepPath != null && r.path === keepPath;
    }),
  };
}

/**
 * @param {object} index
 * @param {string} checkoutDir
 */
export function reconcileStoryFile(index, checkoutDir) {
  const current = findStoryEpubPath(checkoutDir);
  if (!current) {
    return index;
  }
  const full = path.join(checkoutDir, current);
  if (!fs.existsSync(full)) {
    return index;
  }
  const mtime = fs.statSync(full).mtimeMs;
  const prevPath = index.storyFile?.path ?? null;
  const pathChanged = prevPath !== current;
  const mtimeChanged = index.storyFile?.mtime !== mtime;

  if (!pathChanged && !mtimeChanged) {
    return index;
  }

  let next = dropLooseManuscriptRecords(index, "book1", current);
  next = {
    ...next,
    records: next.records.filter((r) => r.path !== current),
  };
  for (const record of extractPath(checkoutDir, current)) {
    const { rank: _rank, ...rest } = record;
    next.records.push({ ...rest, source: "story-sync" });
  }
  next.storyFile = { path: current, mtime };
  next.builtAt = new Date().toISOString();
  next.builtBy = "story-sync";
  return next;
}

/**
 * @param {string} checkoutDir
 * @returns {string | null}
 */
export function gitHead(checkoutDir) {
  const r = spawnSync("git", ["-C", checkoutDir, "rev-parse", "HEAD"], {
    encoding: "utf8",
  });
  if (r.status !== 0) {
    return null;
  }
  return r.stdout.trim() || null;
}

/**
 * @param {string} checkoutDir
 * @param {string} fromSha
 * @param {string} toSha
 * @returns {string[]}
 */
export function gitChangedPaths(checkoutDir, fromSha, toSha) {
  const r = spawnSync(
    "git",
    ["-C", checkoutDir, "diff", "--name-only", `${fromSha}..${toSha}`],
    { encoding: "utf8" }
  );
  if (r.status !== 0) {
    return [];
  }
  return r.stdout
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}

/**
 * @param {string} indexPath
 * @param {object} index
 */
function writeIndexFile(indexPath, index) {
  fs.mkdirSync(path.dirname(indexPath), { recursive: true });
  const tmp = `${indexPath}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, `${JSON.stringify(index, null, 2)}\n`, "utf8");
  fs.renameSync(tmp, indexPath);
}

/**
 * Refresh `.search/index.json` from git moves in the checkout.
 *
 * @param {string} checkoutDir
 * @param {{ changedPaths?: string[] }} [options]
 * @returns {{ created: boolean, updatedPaths: string[], indexPath: string }}
 */
export function refreshSearchIndexFromCheckout(checkoutDir, options = {}) {
  const indexPath = path.join(checkoutDir, ".search/index.json");
  const head = gitHead(checkoutDir);

  if (!fs.existsSync(indexPath)) {
    const extracted = extractCheckout(checkoutDir);
    const index = {
      ...extracted,
      libraryVersion: LIBRARY_VERSION,
      builtBy: "extract",
      builtAt: new Date().toISOString(),
      repoHead: head ?? undefined,
      records: extracted.records.map((record) => {
        const { rank: _rank, ...rest } = record;
        return rest;
      }),
    };
    writeIndexFile(indexPath, index);
    return { created: true, updatedPaths: ["*"], indexPath };
  }

  let index = JSON.parse(fs.readFileSync(indexPath, "utf8"));
  /** @type {string[]} */
  let updatedPaths = [];

  let changedPaths = options.changedPaths ?? [];
  if (changedPaths.length === 0 && head) {
    const from = index.repoHead;
    if (!from) {
      index.repoHead = head;
    } else if (from !== head) {
      changedPaths = gitChangedPaths(checkoutDir, from, head);
      index.repoHead = head;
    }
  }

  const indexed = filterIndexedPaths(changedPaths);
  if (indexed.length > 0) {
    index = updateIndex(index, checkoutDir, indexed);
    updatedPaths = indexed;
  }

  const afterStory = reconcileStoryFile(index, checkoutDir);
  if (afterStory !== index) {
    index = afterStory;
    if (index.storyFile?.path && !updatedPaths.includes(index.storyFile.path)) {
      updatedPaths.push(index.storyFile.path);
    }
  }

  if (updatedPaths.length > 0 || (head && index.repoHead !== head)) {
    if (head) {
      index.repoHead = head;
    }
    index.builtAt = new Date().toISOString();
    if (!index.builtBy) {
      index.builtBy = "refresh";
    }
    writeIndexFile(indexPath, index);
  } else if (head && !index.repoHead) {
    index.repoHead = head;
    writeIndexFile(indexPath, index);
  }

  return { created: false, updatedPaths, indexPath };
}