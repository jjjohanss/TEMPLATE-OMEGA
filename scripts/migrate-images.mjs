#!/usr/bin/env node
/**
 * Moves images/PDFs hosted on Base44 into YOUR Supabase Storage and updates every link.
 *
 *  1. Database: scans brokers, listings, news_stories for Base44 URLs, re-hosts the files, patches the rows.
 *  2. Code:     scans src/ and index.html (logo, Expertise images, PDFs) and rewrites them.
 *
 * Run from the project folder (Command Prompt, not PowerShell):
 *   set SUPABASE_URL=https://YOURREF.supabase.co
 *   set SUPABASE_SERVICE_KEY=your-service-role-key
 *   node scripts/migrate-images.mjs --dry-run      (shows what it WOULD do, changes nothing)
 *   node scripts/migrate-images.mjs                (does it)
 *
 * Optional: --also=farislee.com   also re-host files from your old WordPress site (broker photos).
 * The service_role key is SECRET: only type it in your own terminal, never save it in the project.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const { SUPABASE_URL, SUPABASE_SERVICE_KEY } = process.env;
const args = process.argv.slice(2);
const DRY = args.includes("--dry-run");
const also = args.filter((a) => a.startsWith("--also=")).map((a) => a.slice(7).toLowerCase());

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_KEY. See the instructions at the top of this file.");
  process.exit(1);
}
const BASE = SUPABASE_URL.replace(/\/+$/, "");
const BUCKET = "uploads";
const TABLES = ["brokers", "listings", "news_stories"];
const hdr = { apikey: SUPABASE_SERVICE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_KEY}` };

const URL_RE = /https?:\/\/[^\s"'<>)\\,\]]+/gi;
const isMine = (u) => u.startsWith(`${BASE}/storage/`);
const FILE_EXT = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg", ".pdf"];
function shouldMove(u) {
  if (isMine(u)) return false;
  let host, pathname; try { const p = new URL(u); host = p.hostname.toLowerCase(); pathname = p.pathname.toLowerCase(); } catch { return false; }
  // Only real image/PDF files. Never web pages (e.g. farislee.com/contact), which must stay normal links.
  if (!FILE_EXT.some((e) => pathname.endsWith(e))) return false;
  if (host.includes("base44")) return true;
  return also.some((h) => host === h || host.endsWith("." + h));
}
const mime = (f) => ({ ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".gif": "image/gif", ".svg": "image/svg+xml", ".pdf": "application/pdf" }[path.extname(f).toLowerCase()] || "application/octet-stream");

const cache = new Map(); // old -> new
const failures = [];
let moved = 0;

async function moveOne(oldUrl) {
  const clean = oldUrl.replace(/[.;:]+$/, "");
  if (cache.has(clean)) return cache.get(clean);
  let name = "file";
  try { name = decodeURIComponent(new URL(clean).pathname.split("/").pop() || "file"); } catch {}
  name = name.replace(/[^\w.\-]+/g, "_");
  const key = `migrated/${crypto.createHash("md5").update(clean).digest("hex").slice(0, 8)}_${name}`;
  const newUrl = `${BASE}/storage/v1/object/public/${BUCKET}/${key}`;

  if (DRY) { console.log(`  would move: ${clean}\n          ->  ${newUrl}`); cache.set(clean, newUrl); return newUrl; }

  try {
    const res = await fetch(clean);
    if (!res.ok) throw new Error(`download failed (${res.status})`);
    const buf = Buffer.from(await res.arrayBuffer());
    const up = await fetch(`${BASE}/storage/v1/object/${BUCKET}/${key}`, {
      method: "POST",
      headers: { ...hdr, "Content-Type": res.headers.get("content-type") || mime(name), "x-upsert": "true", "cache-control": "max-age=31536000" },
      body: buf,
    });
    if (!up.ok) {
      const t = await up.text();
      if (/row-level security|AccessDenied|Unauthorized/i.test(t)) {
        console.error("\nSTOP: Supabase rejected the upload. The key you set is NOT the service_role/secret key.\nCopy the key labelled 'service_role' (or 'secret', starting sb_secret_) from Project Settings > API Keys and set SUPABASE_SERVICE_KEY again.");
        process.exit(1);
      }
      throw new Error(`upload failed (${up.status}) ${t}`);
    }
    moved++;
    console.log(`  ✓ ${name}`);
    cache.set(clean, newUrl);
    return newUrl;
  } catch (e) {
    console.warn(`  ✗ ${clean}\n      ${e.message}`);
    failures.push(clean);
    cache.set(clean, clean);   // leave link unchanged
    return clean;
  }
}

async function rewrite(text) {
  const urls = [...new Set((text.match(URL_RE) || []).map((u) => u.replace(/[.;:]+$/, "")).filter(shouldMove))];
  for (const u of urls) text = text.split(u).join(await moveOne(u));
  return text;
}

// ---------- 1. database ----------
console.log(DRY ? "== DRY RUN: nothing will be changed ==\n" : "");
console.log("Database:");
for (const table of TABLES) {
  const r = await fetch(`${BASE}/rest/v1/${table}?select=*`, { headers: hdr });
  if (!r.ok) { console.error(`  could not read ${table}: ${r.status} ${await r.text()}`); process.exit(1); }
  const rows = await r.json();
  let changedRows = 0;
  for (const row of rows) {
    const patch = {};
    for (const [col, val] of Object.entries(row)) {
      if (val == null || typeof val === "number" || typeof val === "boolean") continue;
      const before = JSON.stringify(val);
      if (!/https?:\/\//.test(before)) continue;
      const after = await rewrite(before);
      if (after !== before) patch[col] = JSON.parse(after);
    }
    if (Object.keys(patch).length) {
      changedRows++;
      if (!DRY) {
        const u = await fetch(`${BASE}/rest/v1/${table}?id=eq.${encodeURIComponent(row.id)}`, {
          method: "PATCH", headers: { ...hdr, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(patch),
        });
        if (!u.ok) console.warn(`  ✗ could not update ${table} ${row.id}: ${u.status} ${await u.text()}`);
      }
    }
  }
  console.log(`  ${table}: ${changedRows} row(s) ${DRY ? "need" : ""} updating`);
}

// ---------- 2. source code ----------
console.log("\nSource code:");
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", "dist", ".git"].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if ([".js", ".jsx", ".ts", ".tsx", ".css", ".html", ".json"].includes(path.extname(e.name))) out.push(p);
  }
  return out;
}
const files = [...(fs.existsSync("src") ? walk("src") : []), ...(fs.existsSync("index.html") ? ["index.html"] : [])];
for (const p of files) {
  const before = fs.readFileSync(p, "utf8");
  if (!/https?:\/\//.test(before)) continue;
  const after = await rewrite(before);
  if (after !== before) { if (!DRY) fs.writeFileSync(p, after); console.log(`  ${DRY ? "would update" : "updated"} ${p}`); }
}

console.log(`\nDone. ${DRY ? "" : `${moved} file(s) moved. `}${failures.length ? `${failures.length} failed (listed above; those links were left unchanged).` : "No failures."}`);
if (!DRY) console.log("Next: redeploy the site so the code changes go live:  npx vercel --prod");
