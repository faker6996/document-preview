import assert from "node:assert/strict";
import { test } from "vitest";
import { decodeText } from "../src/lib/decode-text";

const bytes = (...values: number[]) => new Uint8Array(values).buffer;
const utf16le = (text: string, bom = false) => {
  const codes = Array.from(text, (character) => character.charCodeAt(0)).flatMap((code) => [code & 0xff, code >> 8]);
  return bytes(...(bom ? [0xff, 0xfe] : []), ...codes);
};

test("Unicode text is decoded with or without a byte-order mark", () => {
  assert.equal(decodeText(new TextEncoder().encode("Tiếng Việt").buffer as ArrayBuffer), "Tiếng Việt");
  assert.equal(decodeText(bytes(0xef, 0xbb, 0xbf, 0x61)), "a");
  assert.equal(decodeText(utf16le("tên,tuổi", true)), "tên,tuổi");
  assert.equal(decodeText(utf16le("name,age\n")), "name,age\n");
  assert.equal(decodeText(bytes()), "");
});

test("legacy code pages follow the locale or the explicit encoding", () => {
  assert.equal(decodeText(bytes(0x93, 0xfa, 0x96, 0x7b), { locale: "ja" }), "日本");
  assert.equal(decodeText(bytes(0xc7, 0xd1), { locale: "ko-KR" }), "한");
  assert.equal(decodeText(bytes(0xd0, 0x61), { locale: "vi" }), "Đa");
  assert.equal(decodeText(bytes(0xe9, 0x74, 0xe9), {}), "été");
  assert.equal(decodeText(bytes(0x93, 0xfa), { locale: "en", fallbackEncoding: "shift_jis" }), "日");
  assert.equal(decodeText(bytes(0xe9), { fallbackEncoding: "not-an-encoding" }), "\ufffd");
});
