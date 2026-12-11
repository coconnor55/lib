# Repo searcher

**Status:** Implemented in `lib/search` v0.1.0 (library package 0.1.3), Mage caller 0.1.219. 11 December 2026.

The searcher is a shared library. It indexes one local checkout and answers a query from that index. Mage’s Texas Navy pages are the first caller. The same library can point at another checkout later. A page that lists checkouts is outside this specification.

## What you see

The search box sits at the top of every Texas Navy page. That includes the category page and each book page under it. The box expands and the hits appear in that expansion.

Hits are one grid. A click opens that hit. The first page holds up to 20. **More results** is the next page, again up to 20.

Above the hits, one line shows the searcher version and how long that query took on this machine:

```text
v3.1.0 completed in 1.267 seconds
```

`v3.1.0` in that example is the shape, not a version assigned here. The number is the searcher library’s own version. It is not the Mage version and it is not the current `lib` version. The time is the query, in seconds, with three digits after the decimal.

Markdown hits render as markdown. A book chapter renders as the chapter, not as plain text.

## Index

The index is a JSON file rebuilt from the checkout. It is a cache. The files in the checkout stay the originals. The JSON file is gitignored. It lives in the checkout at `.search/index.json`.

Use that JSON file. Postgres stays available if a measured query, or a crosslink, cannot be answered from the JSON at a speed you will accept. Do not add a Postgres index until that measurement is written down. Do not keep two indexes.

A query reads the JSON on this machine. It does not call a model and it does not need a network.

AI may write ranks into the JSON when a model is available. Those ranks stay in the file. A later query uses them and does not call the model. If the ranks have never been built, the query still returns matches from the text, titles, and filenames.

**Summarize** is a separate control on the results. It runs only when you ask for it. If no model is configured, the control is absent and the hits remain.

Rebuild the JSON when an indexed file is newer than the index. Replacing the newest `.docx` or `.epub` in `bookN/manuscript/` is that case. The text rebuild does not call a model. Refreshing the AI ranks is a separate step.

### Build once

From the `lib` package:

```bash
npm run build-search-index -- --dir /path/to/texasnavy
```

The command writes `.search/index.json` in that checkout. It refuses to overwrite unless you pass `--force`. Pass `--with-ai` only when `LIB_SEARCH_RANK_HOOK` points at a module that exports `rankRecords(records)`. A `gitpush` refresh never calls a model.

## What is searched

The index covers the whole checkout.

The first results are the ranked hits: the story export, and the bible (people, ships, battles, places). A common name returns those files first. It does not list every paragraph.

The rest waits behind controls:

- **More results** shows further passages for the same query.
- **Include Kickstarter** adds the Kickstarter files.
- **Include Conversations** adds `series/conversations/`.
- The same kind of control covers other secondary files.

A click that names a second thing runs the query again with both terms required. A Jim Walker hit that mentions Pass Cavallo can be opened as Jim Walker and Pass Cavallo.

## Book text

Book 1’s live text is Atticus. An export is a copy. The newest `.docx` or `.epub` sitting directly in `bookN/manuscript/` is the story file for that book. A file in a subfolder is not in that contest. A `.txt` file is excluded. On 11 December 2026, Book 1’s file is `book1/manuscript/The Call of the Bay-EID3hjpPrC.epub` (13 November 2026, 17:51).

`archive-gunfire-title/` and `lone-star-sails/` are directories under `book1/manuscript/`. They are not the primary folder. They are out of the contest.

Book 2 is still in Pages. It has not moved to Atticus. The file is `Gunfire in the Gulf Lieutenant JW.pages` in iCloud Pages (`~/Library/Mobile Documents/com~apple~Pages/Documents/`). Finder shows it as iCloud Drive → Pages. This checkout has no Book 2 manuscript. `book2/manuscript/` is empty. A Book 2 query hits the bible and the other indexed files until an export is dropped in `book2/manuscript/`. Edit opens that Pages file. Pages stays on this Mac.

Do not edit an export. Do not build a second editor.

## Hits

Each hit is one item from the file it came from.

A book hit is one passage in a chapter. More than one passage from the same chapter may appear. **More results** holds the ones the first page leaves off.

A book hit opens that chapter. **Previous** and **Next** follow the epub contents order. The 13 November file’s contents are Roaring Forty, Foreword, chapters 1–18, References, and Endnotes.

A passage with an endnote marker shows that note from the epub Endnotes. `series/conversations/endnotes.md` is a conversation file. It appears when **Include Conversations** is on. It does not replace the printed note.

A hit may show images that sit in the matched folder, or in `book1/chapters/chapter-N/` for epub chapter N. Which file is the plate, when a folder holds many drafts, is not decided.

Rendered text links a known person, ship, battle, or chapter to its file. A bare surname, “Brown”, or “Goliad” does not pick a file. It lists the candidates. W. Brown and J. Brown stay distinct.

## Edit

There is no editor in the page.

| Source | Opens |
|---|---|
| A markdown file | Typora, on this Mac. Another local app is acceptable if you name it. |
| A Book 1 chapter | Atticus. The app is [https://app.atticus.io](https://app.atticus.io). The book id is `f2c16a7c-1b87-42b7-bbd9-a49b5841cb4d`. A chapter link is `https://app.atticus.io/books/{bookId}/{chapterFileId}`. Chapter 1 in the 13 November epub is `aqNOi9AAPG2gGWdv`, the same id you gave. The library reads the other chapter ids from that epub’s contents. |
| Book 2 | Pages, on this Mac. The file is `Gunfire in the Gulf Lieutenant JW.pages` in iCloud Pages. |

## Outside this specification

- A public site.
- An editor in the browser.
- A web page per person, ship, or battle.
- A page that lists other checkouts.
- A Postgres index before a measurement says the JSON file is not fast enough, or cannot hold a crosslink.

## Still open

1. Which image file to show when a folder has many drafts.
