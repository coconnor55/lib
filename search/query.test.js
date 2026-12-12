import { test } from "node:test";
import assert from "node:assert/strict";
import { query } from "./query.js";

const fixtureIndex = {
  libraryVersion: "0.1.0",
  records: [
    {
      id: "e1",
      kind: "entity",
      group: "primary",
      path: "series/bible/people/walker-jim.md",
      title: "Jim Walker",
      text: "Consultation; Allen's agent for letter of marque",
      order: 0,
      rank: 1,
    },
    {
      id: "pass-ch10",
      kind: "passage",
      group: "primary",
      path: "book1/manuscript/story.epub",
      title: "Christmas in Galveston",
      text: "delivered the letter of marque and the 1824 flag",
      order: 50,
    },
    {
      id: "en1",
      kind: "endnote",
      group: "primary",
      path: "book1/manuscript/story.epub",
      title: "Endnotes",
      text: "has Jim receive papers on November 30",
      order: 200,
    },
    {
      id: "kick",
      kind: "passage",
      group: "kickstarter",
      path: "book1/kickstarter/x.md",
      title: "KS",
      text: "Jim Walker letter of marque",
      order: 0,
    },
  ],
};

test("endnote ranks before chapter passage when no entity in result set", () => {
  const index = {
    libraryVersion: "0.1.0",
    records: [
      {
        id: "pass-ch10",
        kind: "passage",
        group: "primary",
        path: "book1/manuscript/story.epub",
        title: "Chapter Six",
        text: "Jim Walker and the letter of marque",
        order: 50,
      },
      {
        id: "en1",
        kind: "endnote",
        group: "primary",
        path: "book1/manuscript/story.epub",
        title: "Endnotes",
        text: "Jim Walker letter of marque note",
        order: 200,
      },
    ],
  };
  const result = query(index, ["Jim", "Walker", "marque"]);
  assert.equal(result.hits[0].kind, "endnote");
  assert.equal(result.hits[1].kind, "passage");
});

test("entity ranks before endnote and passage", () => {
  const result = query(fixtureIndex, ["marque"]);
  assert.equal(result.hits[0].kind, "entity");
  const kinds = result.hits.map((h) => h.kind);
  assert.ok(kinds.indexOf("endnote") < kinds.indexOf("passage"));
});

test("primary excludes kickstarter by default", () => {
  const result = query(fixtureIndex, ["Jim", "Walker", "marque"]);
  assert.ok(!result.hits.some((h) => h.group === "kickstarter"));
  const withKs = query(fixtureIndex, ["Jim", "Walker", "marque"], {
    include: { kickstarter: true },
  });
  assert.ok(withKs.hits.some((h) => h.group === "kickstarter"));
});

test("title relevance ranks named entity before incidental mentions", () => {
  const index = {
    libraryVersion: "0.1.0",
    records: [
      {
        id: "milam",
        kind: "entity",
        group: "primary",
        path: "series/bible/ships/benjamin-r-milam/ship.md",
        title: "*Benjamin R. Milam*",
        text: "Not in Book 1. Do not put her beside *Terrible*. letter of marque recalled.",
        rank: 0,
        order: 0,
      },
      {
        id: "terrible",
        kind: "entity",
        group: "primary",
        path: "series/bible/ships/terrible/ship.md",
        title: "*Terrible*",
        text: "Jim receives the letter of marque for this schooner.",
        rank: 0,
        order: 0,
      },
    ],
  };
  const result = query(index, ["terrible", "marque"]);
  assert.equal(result.hits[0].id, "terrible");
  assert.equal(result.hits[1].id, "milam");
});

test("partial term match includes records and ranks by match count", () => {
  const index = {
    libraryVersion: "0.1.0",
    records: [
      {
        id: "all4",
        kind: "entity",
        group: "primary",
        path: "series/ships/congreso.md",
        title: "Congreso",
        text: "congreso mexicano harbor chain",
        rank: 0,
        order: 0,
      },
      {
        id: "two",
        kind: "entity",
        group: "primary",
        path: "series/ships/other.md",
        title: "Other",
        text: "congreso mexicano",
        rank: 0,
        order: 0,
      },
      {
        id: "one",
        kind: "entity",
        group: "primary",
        path: "series/ships/chain.md",
        title: "Chain",
        text: "harbor chain detail",
        rank: 0,
        order: 0,
      },
      {
        id: "none",
        kind: "entity",
        group: "primary",
        path: "series/ships/none.md",
        title: "Unrelated",
        text: "no query tokens here",
        rank: 0,
        order: 0,
      },
    ],
  };
  const result = query(index, ["congreso", "mexicano", "harbor", "chain"]);
  assert.equal(result.total, 3);
  const ids = result.hits.map((h) => h.id);
  assert.equal(ids[0], "all4");
  assert.deepEqual(new Set(ids), new Set(["all4", "two", "one"]));
});

test("stop words and word boundaries do not boost incidental entity hits", () => {
  const index = {
    libraryVersion: "0.1.0",
    records: [
      {
        id: "weather-sheet",
        kind: "passage",
        group: "primary",
        path: "series/references/weather/README.md",
        title: "Gulf weather sheet, 15 Oct 1835–31 Oct 1836",
        text: "Constructed series for the novel. Gulf weather compilation.",
        rank: 0,
        order: 0,
      },
      {
        id: "victoria",
        kind: "entity",
        group: "primary",
        path: "series/bible/ships/victoria/ship.md",
        title: "*Victoria* (Gulf brig, 1824)",
        text: "maybe 200 tons, weathered. Do not cite as the page for Gulf.",
        rank: 0,
        order: 0,
      },
    ],
  };
  const result = query(index, ["weather", "patterns", "for", "the", "gulf"]);
  assert.equal(result.hits[0].id, "weather-sheet");
});

test("pagination returns twenty per page", () => {
  const records = [];
  for (let i = 0; i < 25; i++) {
    records.push({
      id: `p${i}`,
      kind: "passage",
      group: "primary",
      path: "book1/manuscript/story.epub",
      title: `Ch ${i}`,
      text: "marque token",
      order: i,
    });
  }
  const page1 = query({ records }, ["marque"], { page: 1, pageSize: 20 });
  assert.equal(page1.hits.length, 20);
  assert.equal(page1.hasMore, true);
  const page2 = query({ records }, ["marque"], { page: 2, pageSize: 20 });
  assert.equal(page2.hits.length, 5);
  assert.equal(page2.hasMore, false);
});