export type SearchKind = "entity" | "endnote" | "chapter" | "passage";
export type SearchGroup = "primary" | "kickstarter" | "conversations" | "other";

export type SearchRecord = {
  id: string;
  kind: SearchKind;
  group: SearchGroup;
  path: string;
  title: string;
  text: string;
  order?: number;
  rank?: number;
  source?: string;
  chapterFileId?: string;
  paragraphIndex?: number;
};

export type SearchIndex = {
  libraryVersion: string;
  builtAt: string;
  builtBy: string;
  repoHead?: string;
  storyFile?: { path: string; mtime: number } | null;
  records: SearchRecord[];
};

export function query(
  index: SearchIndex,
  terms: string[],
  options?: {
    page?: number;
    pageSize?: number;
    include?: Partial<Record<SearchGroup, boolean>>;
  }
): {
  libraryVersion: string;
  elapsedSeconds: number;
  terms: string[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
  hits: SearchRecord[];
};

export function parseQueryTerms(query: string): string[];
export function updateIndex(
  index: SearchIndex,
  checkoutDir: string,
  changedPaths: string[]
): SearchIndex;
export function extractCheckout(checkoutDir: string): SearchIndex;
export function extractPath(checkoutDir: string, relPath: string): SearchRecord[];
export function findStoryEpubPath(checkoutDir: string): string | null;
export function filterIndexedPaths(changedPaths: string[]): string[];
export const LIBRARY_VERSION: string;