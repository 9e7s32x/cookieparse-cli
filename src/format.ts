import { describeExpiry } from "./parse.ts";
import type { ParsedCookie } from "./parse.ts";

export type SortKey = "name" | "expiry" | "none";

export interface TableOptions {
  now: Date;
}

function pad(value: string, width: number): string {
  if (value.length >= width) {
    return value;
  }
  return value + " ".repeat(width - value.length);
}

function flag(value: boolean): string {
  return value ? "yes" : "no";
}

function expiryRank(cookie: ParsedCookie, now: Date): number {
  if (cookie.attributes.maxAgeSeconds !== null) {
    return cookie.attributes.maxAgeSeconds;
  }
  if (cookie.attributes.expires === null) {
    return Number.MAX_SAFE_INTEGER;
  }
  return Date.parse(cookie.attributes.expires) - now.getTime();
}

export function sortCookies(cookies: ParsedCookie[], sort: SortKey, now: Date): ParsedCookie[] {
  const copy = cookies.slice();
  if (sort === "name") {
    copy.sort((left, right) => left.name.localeCompare(right.name));
  } else if (sort === "expiry") {
    copy.sort((left, right) => expiryRank(left, now) - expiryRank(right, now));
  }
  return copy;
}

export function toRow(cookie: ParsedCookie, now: Date): string[] {
  return [
    cookie.name,
    cookie.value,
    flag(cookie.attributes.secure),
    flag(cookie.attributes.httpOnly),
    cookie.attributes.sameSite,
    describeExpiry(cookie, now)
  ];
}

export function renderTable(cookies: ParsedCookie[], options: TableOptions): string {
  const headers = ["NAME", "VALUE", "SECURE", "HTTPONLY", "SAMESITE", "EXPIRES"];
  const rows = cookies.map((cookie) => toRow(cookie, options.now));
  const widths = headers.map((header, column) =>
    rows.reduce((max, row) => Math.max(max, row[column].length), header.length)
  );
  const lines = [headers, ...rows].map((row) =>
    row.map((cell, column) => pad(cell, widths[column])).join("  ").trimEnd()
  );
  return lines.join("\n");
}
