import assert from "node:assert/strict";
import { test } from "vitest";
import { type ArchiveEntry, buildArchiveRows } from "../src/lib/archive-utils";

const file = (path: string): ArchiveEntry => ({
  path,
  name: path.split("/").pop() ?? path,
  directory: false,
  sizeBytes: 1,
  compressedBytes: 1,
  previewable: true,
});

test("rows follow the folder tree, including folders the archive only implies", () => {
  const entries = [file("z.txt"), file("src/lib/b.ts"), file("src/a.ts"), file("src/lib/a.ts")];
  assert.deepEqual(
    buildArchiveRows(entries, () => true).map((row) => `${row.depth}:${row.path}`),
    ["0:src/", "1:src/lib/", "2:src/lib/a.ts", "2:src/lib/b.ts", "1:src/a.ts", "0:z.txt"],
  );
  assert.deepEqual(
    buildArchiveRows(entries, (path) => path === "src/").map((row) => row.path),
    ["src/", "src/lib/", "src/a.ts", "z.txt"],
  );
});
