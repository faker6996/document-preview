// @vitest-environment jsdom
import assert from "node:assert/strict";
import { test } from "vitest";
import { isDangerousUrl, openExternalLinksInNewTab, stripActiveContent } from "../src/lib/sanitize";

test("stripActiveContent removes executable content but keeps layout", () => {
  const html = stripActiveContent(
    '<div style="color:red" onclick="steal()"><script>alert(1)</script><a href="javascript:alert(1)">x</a><a href="data:text/html,<script>1</script>">y</a><img src="a.png" onerror="x()"><img src="data:image/png;base64,AAAA"><iframe src="//evil"></iframe>Slide</div>',
  );
  assert.ok(!/script|onclick|onerror|javascript:|data:text\/html|iframe/i.test(html), html);
  assert.ok(html.includes('style="color:red"'));
  assert.ok(html.includes('src="a.png"'));
  assert.ok(html.includes('src="data:image/png;base64,AAAA"'));
  assert.ok(html.includes("Slide"));
});

test("obfuscated script URLs are recognised like a browser would", () => {
  for (const url of [
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "java\tscript:alert(1)",
    "java\nscript:alert(1)",
    "java\r\nscript:alert(1)",
    "\u0001javascript:alert(1)",
    "  javascript:alert(1)",
    "javascript\t:alert(1)",
    "vbscript:x",
    "data:text/html,x",
    "data: text/html,x",
    "data:image/svg+xml,<svg/>",
  ]) {
    assert.ok(isDangerousUrl(url), JSON.stringify(url));
  }
  for (const url of ["https://a.test/javascript:x", "/a b", "#top", "mailto:a@b.test", "data:image/png;base64,AA", "", null]) {
    assert.ok(!isDangerousUrl(url), JSON.stringify(url));
  }
});

test("no link in sanitized HTML resolves to a script URL", () => {
  const html = stripActiveContent(
    '<a href="java&#9;script:alert(1)">a</a><a href="&#1;javascript:alert(1)">b</a><svg><a xlink:href="java&#10;script:alert(1)"><animate attributeName="href" values="javascript:alert(1)"/><text>c</text></a></svg>',
  );
  const doc = new DOMParser().parseFromString(html, "text/html");
  assert.equal(doc.querySelectorAll("[href], [*|href], animate").length, 0, html);
  assert.match(doc.body.textContent ?? "", /abc/);
});

test("isolateFromPage keeps untrusted HTML from restyling or covering the app", () => {
  const html = stripActiveContent(
    '<style>body{display:none}</style><div class="fixed inset-0" style="position:fixed" id="root" name="x">a</div><code class="language-ts hljs">b</code>',
    { isolateFromPage: true },
  );
  assert.equal(html, '<div>a</div><code class="language-ts">b</code>');
});

test("external links open in a new tab, in-document links do not", () => {
  const root = document.createElement("div");
  root.innerHTML = '<a href="https://a.test">a</a><a href="//b.test">b</a><a href="#c">c</a>';
  openExternalLinksInNewTab(root);
  assert.deepEqual(Array.from(root.querySelectorAll("a"), (a) => a.target), ["_blank", "_blank", ""]);
});
