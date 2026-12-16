// Flatten a JSON array of objects into a dotted-key CSV table.
//
// Nested plain objects flatten with '.' keys; arrays stay compact JSON
// strings; null and missing fields are empty. Columns are every unique
// flattened key, sorted lexicographically (UTF-16 code units, the default
// string sort); rows keep input order. RFC 4180 quoting. Reads the single
// /input/<id>.in, writes /output/<id>.out.

import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const inDir = process.env.MAKEFUN_INPUT_DIR ?? "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const name = readdirSync(inDir).find((f) => f.endsWith(".in")) as string;
const rows = JSON.parse(readFileSync(join(inDir, name), "utf8")) as unknown[];

const flatRows: Map<string, string>[] = [];
const columns = new Set<string>();

function walk(value: unknown, prefix: string, out: Map<string, string>): void {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    for (const [key, child] of Object.entries(value)) {
      walk(child, prefix === "" ? key : prefix + "." + key, out);
    }
    return;
  }
  if (prefix === "") return;
  columns.add(prefix);
  if (value === null) out.set(prefix, "");
  else if (Array.isArray(value)) out.set(prefix, JSON.stringify(value));
  else out.set(prefix, String(value));
}

for (const row of rows) {
  const flat = new Map<string, string>();
  walk(row, "", flat);
  flatRows.push(flat);
}

const header = [...columns].sort();
const NEEDS_QUOTE = /[",\r\n]/;
const quote = (s: string): string =>
  NEEDS_QUOTE.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;

const lines = [header.map(quote).join(",")];
for (const flat of flatRows) {
  lines.push(header.map((col) => quote(flat.get(col) ?? "")).join(","));
}

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, name.slice(0, -3) + ".out"), lines.join("\n") + "\n");
