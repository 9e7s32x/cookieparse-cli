import test from "node:test";
import assert from "node:assert/strict";
import { describeExpiry, isExpired, parseSetCookie } from "../src/parse.ts";

const now = new Date("2024-05-01T00:00:00.000Z");

test("max-age wins over an absolute expiry", () => {
  const cookie = parseSetCookie("a=1; Expires=Wed, 01 May 2024 06:00:00 GMT; Max-Age=0");
  assert.equal(isExpired(cookie, now), true);
  assert.equal(describeExpiry(cookie, now), "session-over");
});

test("session cookies never report as expired", () => {
  const cookie = parseSetCookie("a=1; Path=/");
  assert.equal(isExpired(cookie, now), false);
  assert.equal(describeExpiry(cookie, now), "session");
});

test("absolute expiry rounds to days beyond 48 hours", () => {
  const cookie = parseSetCookie("a=1; Expires=Sat, 04 May 2024 00:00:00 GMT");
  assert.equal(isExpired(cookie, now), false);
  assert.equal(describeExpiry(cookie, now), "3d");
});

test("past expiry is reported as expired", () => {
  const cookie = parseSetCookie("a=1; Expires=Tue, 30 Apr 2024 00:00:00 GMT");
  assert.equal(isExpired(cookie, now), true);
  assert.equal(describeExpiry(cookie, now), "expired");
});
