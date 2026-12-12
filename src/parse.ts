export type SameSite = "strict" | "lax" | "none" | "unspecified";

export interface CookieAttributes {
  expires: string | null;
  maxAgeSeconds: number | null;
  domain: string | null;
  path: string | null;
  secure: boolean;
  httpOnly: boolean;
  sameSite: SameSite;
  partitioned: boolean;
}

export interface ParsedCookie {
  name: string;
  value: string;
  attributes: CookieAttributes;
  warnings: string[];
}

const FLAG_ATTRIBUTES = new Set(["secure", "httponly", "partitioned"]);

export function emptyAttributes(): CookieAttributes {
  return {
    expires: null,
    maxAgeSeconds: null,
    domain: null,
    path: null,
    secure: false,
    httpOnly: false,
    sameSite: "unspecified",
    partitioned: false
  };
}

export function parseExpiry(raw: string): string | null {
  const time = Date.parse(raw.trim());
  if (Number.isNaN(time)) {
    return null;
  }
  return new Date(time).toISOString();
}

export function parseSameSite(raw: string): SameSite {
  const lowered = raw.trim().toLowerCase();
  if (lowered === "strict" || lowered === "lax" || lowered === "none") {
    return lowered;
  }
  return "unspecified";
}

export function parseMaxAge(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    return null;
  }
  return Number.parseInt(trimmed, 10);
}

function splitPair(segment: string): [string, string] {
  const index = segment.indexOf("=");
  if (index === -1) {
    return [segment.trim(), ""];
  }
  return [segment.slice(0, index).trim(), segment.slice(index + 1).trim()];
}

export function parseSetCookie(header: string): ParsedCookie {
  const segments = header.split(";");
  const warnings: string[] = [];
  const [name, value] = splitPair(segments[0] ?? "");
  if (name.length === 0) {
    warnings.push("empty cookie name");
  }
  const attributes = emptyAttributes();
  for (const segment of segments.slice(1)) {
    const trimmed = segment.trim();
    if (trimmed.length === 0) {
      continue;
    }
    const [rawKey, rawValue] = splitPair(trimmed);
    const key = rawKey.toLowerCase();
    if (FLAG_ATTRIBUTES.has(key)) {
      if (key === "secure") {
        attributes.secure = true;
      } else if (key === "httponly") {
        attributes.httpOnly = true;
      } else {
        attributes.partitioned = true;
      }
      continue;
    }
    if (key === "expires") {
      const parsed = parseExpiry(rawValue);
      attributes.expires = parsed;
      if (parsed === null) {
        warnings.push(`unparsed expires: ${rawValue}`);
      }
      continue;
    }
    if (key === "max-age") {
      const seconds = parseMaxAge(rawValue);
      attributes.maxAgeSeconds = seconds;
      if (seconds === null) {
        warnings.push(`unparsed max-age: ${rawValue}`);
      }
      continue;
    }
    if (key === "domain") {
      attributes.domain = rawValue;
      continue;
    }
    if (key === "path") {
      attributes.path = rawValue;
      continue;
    }
    if (key === "samesite") {
      attributes.sameSite = parseSameSite(rawValue);
      continue;
    }
    warnings.push(`unknown attribute: ${rawKey}`);
  }
  return { name, value, attributes, warnings };
}

export function parseHeaderFile(text: string): ParsedCookie[] {
  const cookies: ParsedCookie[] = [];
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed.length === 0 || trimmed.startsWith("#")) {
      continue;
    }
    cookies.push(parseSetCookie(trimmed));
  }
  return cookies;
}

export function isExpired(cookie: ParsedCookie, now: Date): boolean {
  if (cookie.attributes.maxAgeSeconds !== null) {
    return cookie.attributes.maxAgeSeconds <= 0;
  }
  if (cookie.attributes.expires === null) {
    return false;
  }
  return Date.parse(cookie.attributes.expires) <= now.getTime();
}

export function describeExpiry(cookie: ParsedCookie, now: Date): string {
  if (cookie.attributes.maxAgeSeconds !== null) {
    if (cookie.attributes.maxAgeSeconds <= 0) {
      return "session-over";
    }
    return `max-age=${cookie.attributes.maxAgeSeconds}s`;
  }
  if (cookie.attributes.expires === null) {
    return "session";
  }
  const delta = Date.parse(cookie.attributes.expires) - now.getTime();
  if (delta <= 0) {
    return "expired";
  }
  const hours = Math.round(delta / 3600000);
  if (hours >= 48) {
    return `${Math.round(hours / 24)}d`;
  }
  return `${hours}h`;
}
