# cookieparse-cli

Reads a file of `Set-Cookie` header lines and prints one row per cookie with
its flags and remaining lifetime. The input is what `curl -D headers.txt` or a
devtools response-header copy produces: one header per line, blank lines
ignored, lines starting with `#` treated as comments.

```sh
node --experimental-strip-types src/cli.ts headers.txt
```

## Sample output

```
NAME        VALUE        SECURE  HTTPONLY  SAMESITE     EXPIRES
csrf_token  b4d9f0       no      no        strict       2h
legacy      removed      no      no        unspecified  expired
session_id  8f21c0a1e5   yes     yes       lax          7d
```

## How it works

- The first `;`-separated segment is split at the first `=` into name and value.
- Attribute names are matched case-insensitively; unrecognised attributes are
  kept in a warning list instead of being dropped silently.
- `Expires` values go through `Date.parse` and are normalised to ISO 8601. An
  unparsable date becomes `null` plus a warning.
- `Max-Age` takes precedence over `Expires` when computing the lifetime column.
- A cookie is reported as expired when `Max-Age` is zero or negative, or when
  the absolute expiry lies before the reference time given by `--now`.

## Options

| Flag | Default | Meaning |
| --- | --- | --- |
| `--json` | off | Emit parsed rows as JSON instead of a table |
| `--sort` | `name` | Sort by `name`, `expiry`, or `none` |
| `--expiring` | off | Keep only cookies expiring within 24 hours |
| `--now` | current time | Reference time for lifetime maths (ISO 8601) |

## Output format

The table pads each column to its widest cell. `SECURE` and `HTTPONLY` render
as `yes` or `no`; `SAMESITE` prints `unspecified` when the attribute is absent.
With `--json` each row has the shape `{ name, value, attributes, warnings }`,
and warnings are never discarded.

## Development and tests

```sh
node --test tests/
```

The parser uses only Node built-ins, and every module is erasable TypeScript so
it runs under `node --experimental-strip-types` without a build step.

## Limitations

- Folded headers and non-ASCII values are not reassembled; each line is treated
  as one complete header.
- Lifetime strings are rounded to hours or days for display; JSON output keeps
  the original ISO timestamp.
- Released under the terms stated in `LICENSE`.
