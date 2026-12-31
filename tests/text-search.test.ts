// @vitest-environment jsdom
import assert from "node:assert/strict";
import { test } from "vitest";
import { findTextMatches, findTextRanges } from "../src/lib/text-search";

test("matches ignore case, do not overlap and respect the limit", () => {
  assert.deepEqual(findTextMatches("Aa aA", "aa"), [0, 3]);
  assert.deepEqual(findTextMatches("aaaa", "aa"), [0, 2]);
  assert.deepEqual(findTextMatches("aaaa", "a", 2), [0, 1]);
  assert.deepEqual(findTextMatches("ĐƯỜNG đường", "đường"), [0, 6]);
  assert.deepEqual(findTextMatches("abc", ""), []);
});

test("ranges span inline elements and skip ignored content", () => {
  const root = document.createElement("div");
  root.innerHTML = "<style>const</style><pre data-search-ignore>const</pre><b>con</b><i>st a; con</i><u>st</u>";
  assert.deepEqual(findTextRanges(root, "const").map(String), ["const", "const"]);
});
