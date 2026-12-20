#!/usr/bin/env node
/**
 * Moves every file hosted on media.base44.com into your Supabase Storage bucket
 * and rewrites the URLs, so nothing depends on Base44 anymore.
 *
 * Handles two places:
 *   1. Your exported data (JSON files from the Base44 dashboard): broker photos, listing images, OM PDFs, news images
 *   2. Your source code (src/ and index.html): logos, Expertise page images, corporate PDF
 *
 * Usage:
 *   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_KEY=xxxx \
 *   node scripts/migrate-assets.mjs ./base44-export
 *
 * ./base44-export = folder containing Broker.json, Listing.json, NewsStory.json (any that you have)
 * The SERVICE key is secret: use it only on your own computer, never put it in the app or commit it.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const { SUPABASE_URL, SUPABASE_SERVICE_KEY } = process.env;
const exportDir = process.argv[2];
if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_KEY env vars."); process.exit(1);
}

const BUCKET = "uploads";
const URL_RE = /https?:\/\/(?:media\.base44\.com|[a-z0-9.-]*base44\.[a-z]+)\/[^\s"'<>)\\]+/gi;
const cache = new Map(); // old url -> new url

const mime = (f) => ({
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".gif": "image/gif", ".svg": "image/svg+xml", ".pdf": "application/pdf",
}[path.extname(f).toLowerCase()] || "application/octet-stream");

async function moveOne(oldUrl) {
  if (cache.has(oldUrl)) return cache.get(oldUrl);
  const res = await fetch(oldUrl);
  if (!res.ok) { console.warn(`  ! could not download (${res.status}): ${oldUrl}`); cache.set(oldUrl, oldUrl); return oldUrl; }
  const buf = Buffer.from(await res.arrayBuffer());
  const name = decodeURIComponent(oldUrl.split("/").pop().split("?")[0]).replace(/[^\w.\-]+/g, "_");
  const key = `migrated/${crypto.createHash("md5").update(oldUrl).digest("hex").slice(0, 8)}_${name}`;
  const up = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${key}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`, "Content-Type": mime(name), "x-upsert": "true" },
    body: buf,
  });
  if (!up.ok) { console.warn(`  ! upload failed (${up.status}) ${await up.text()}`); cache.set(oldUrl, oldUrl); return oldUrl; }
  const newUrl = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${key}`;
  console.log(`  ✓ ${name}`);
  cache.set(oldUrl, newUrl);
  return newUrl;
}

async function rewriteText(text) {
  const urls = [...new Set(text.match(URL_RE) || [])];
  for (const u of urls) text = text.split(u).join(await moveOne(u));
  return text;
}

async function walk(dir, exts, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", "dist", ".git"].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) await walk(p, exts, out);
    else if (exts.includes(path.extname(e.name))) out.push(p);
  }
  return out;
}

// 1) exported data
if (exportDir) {
  console.log("\nExported data:");
  for (const f of fs.readdirSync(exportDir).filter((f) => f.endsWith(".json") || f.endsWith(".csv"))) {
    const p = path.join(exportDir, f);
    const before = fs.readFileSync(p, "utf8");
    const after = await rewriteText(before);
    if (after !== before) { fs.writeFileSync(p, after); console.log(`  rewrote ${f}`); }
  }
}

// 2) source code
console.log("\nSource code:");
const files = [...(await walk("src", [".js", ".jsx", ".ts", ".tsx", ".css"])), "index.html"];
for (const p of files) {
  const before = fs.readFileSync(p, "utf8");
  if (!URL_RE.test(before)) { URL_RE.lastIndex = 0; continue; }
  URL_RE.lastIndex = 0;
  const after = await rewriteText(before);
  fs.writeFileSync(p, after);
  console.log(`  rewrote ${p}`);
}
console.log("\nDone. Re-run `grep -r base44 src index.html` to confirm nothing is left.");
