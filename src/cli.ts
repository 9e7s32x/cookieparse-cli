#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { isExpired, parseHeaderFile } from "./parse.ts";
import { renderTable, sortCookies } from "./format.ts";
import type { SortKey } from "./format.ts";

export interface Options {
  file: string;
  json: boolean;
  sort: SortKey;
  expiring: boolean;
  now: Date;
}

function usage(): string {
  return "usage: cookieparse <headers.txt> [--json] [--sort name|expiry|none] [--expiring] [--now ISO]";
}

export function parseArgs(argv: string[]): Options {
  const options: Options = {
    file: "",
    json: false,
    sort: "name",
    expiring: false,
    now: new Date()
  };
  const rest: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--json") {
      options.json = true;
      continue;
    }
    if (arg === "--expiring") {
      options.expiring = true;
      continue;
    }
    if (arg === "--sort") {
      options.sort = (argv[index + 1] ?? "name") as SortKey;
      index += 1;
      continue;
    }
    if (arg === "--now") {
      options.now = new Date(argv[index + 1] ?? "");
      index += 1;
      continue;
    }
    rest.push(arg);
  }
  options.file = rest[0] ?? "";
  return options;
}

export function main(argv: string[]): number {
  const options = parseArgs(argv);
  if (options.file.length === 0) {
    process.stderr.write(usage() + "\n");
    return 2;
  }
  let text: string;
  try {
    text = readFileSync(options.file, "utf8");
  } catch {
    process.stderr.write(`cannot read ${options.file}\n`);
    return 2;
  }
  let cookies = parseHeaderFile(text);
  if (options.expiring) {
    const horizon = new Date(options.now.getTime() + 86400000);
    cookies = cookies.filter((cookie) => isExpired(cookie, horizon));
  }
  cookies = sortCookies(cookies, options.sort, options.now);
  if (options.json) {
    process.stdout.write(JSON.stringify(cookies, null, 2) + "\n");
  } else {
    process.stdout.write(renderTable(cookies, { now: options.now }) + "\n");
  }
  return 0;
}

process.exitCode = main(process.argv.slice(2));
