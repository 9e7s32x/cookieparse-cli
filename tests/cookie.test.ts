import test from "node:test";
import assert from "node:assert/strict";
import { parseHeaderFile, parseSetCookie } from "../src/parse.ts";
import { renderTable, sortCookies } from "../src/format.ts";

const now = new Date("2024-05-01T00:00:00.000Z");

test("parses a session cookie with a path", () => {
  const cookie = parseSetCookie("sid=abc123; Path=/; HttpOnly");
  assert.equal(cookie.name, "sid");
  assert.equal(cookie.value, "abc123");
  assert.equal(cookie.attributes.path, "/");
  assert.equal(cookie.attributes.httpOnly, true);
  assert.equal(cookie.attributes.sameSite, "unspecified");
  assert.deepEqual(cookie.warnings, []);
});

test("keeps equals signs inside the value", () => {
  const cookie = parseSetCookie("token=a=b=c; Secure");
  assert.equal(cookie.name, "token");
  assert.equal(cookie.value, "a=b=c");
  assert.equal(cookie.attributes.secure, true);
});

test("parses same-site case insensitively", () => {
  const cookie = parseSetCookie("a=1; SameSite=Lax");
  assert.equal(cookie.attributes.sameSite, "lax");
});

test("records a warning for an unparsable expires value", () => {
  const cookie = parseSetCookie("a=1; Expires=not-a-date");
  assert.equal(cookie.attributes.expires, null);
  assert.equal(cookie.warnings.length, 1);
  assert.match(cookie.warnings[0], /unparsed expires/);
});

test("parses max-age as a signed integer", () => {
  const cookie = parseSetCookie("a=1; Max-Age=3600");
  assert.equal(cookie.attributes.maxAgeSeconds, 3600);
  const cleared = parseSetCookie("a=1; Max-Age=0");
  assert.equal(cleared.attributes.maxAgeSeconds, 0);
});

test("skips blank lines and comments in a header file", () => {
  const text = "# captured headers\n\nsid=1; Path=/\ntheme=dark; SameSite=Strict\n";
  const cookies = parseHeaderFile(text);
  assert.equal(cookies.length, 2);
  assert.deepEqual(cookies.map((cookie) => cookie.name), ["sid", "theme"]);
});

test("sorts by name and by remaining lifetime", () => {
  const cookies = parseHeaderFile("b=2; Max-Age=7200\na=1; Max-Age=60\nc=3\n");
  assert.deepEqual(sortCookies(cookies, "name", now).map((c) => c.name), ["a", "b", "c"]);
  assert.deepEqual(sortCookies(cookies, "expiry", now).map((c) => c.name), ["a", "b", "c"]);
});

test("renders a header row with aligned columns", () => {
  const cookies = parseHeaderFile("sid=abc; Secure; HttpOnly; SameSite=Lax\n");
  const table = renderTable(cookies, { now });
  const lines = table.split("\n");
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^NAME\s+VALUE\s+SECURE\s+HTTPONLY\s+SAMESITE\s+EXPIRES$/);
  assert.match(lines[1], /^sid\s+abc\s+yes\s+yes\s+lax\s+session$/);
});
