#!/usr/bin/env node
// Imports a Property CSV exported from Base44 into Supabase.
// Any file/image stored on Base44's servers is copied into the Supabase
// "listings" bucket so nothing breaks when the Base44 app is shut down.
//
// Usage:
//   SUPABASE_URL=https://xxxx.supabase.co \
//   SUPABASE_SERVICE_ROLE_KEY=eyJ... \
//   npm run import-base44 -- path/to/Property_export.csv [--dry-run]
//
// The service-role key bypasses security rules. Use it only on your own
// machine, and never put it in .env.local or in the website build.

import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

const args = process.argv.slice(2);
const csvPath = args.find((a) => !a.startsWith("--"));
const dryRun = args.includes("--dry-run");

if (!csvPath) {
  console.error("Usage: npm run import-base44 -- <Property_export.csv> [--dry-run]");
  process.exit(1);
}
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!dryRun && (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY)) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.");
  process.exit(1);
}

// RFC 4180 CSV parser (handles quotes, escaped quotes, newlines in fields).
function parseCsv(text) {
  const rows = [];
  let row = [], field = "", inQuotes = false;
  text = text.replace(/^﻿/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((v) => v !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((v) => v !== "")) rows.push(row);
  const [header, ...body] = rows;
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), r[i] ?? ""])));
}

const COLUMNS = [
  "title", "tag", "street", "city", "state", "zip", "price", "cap_rate", "image_url",
  "filename", "file_url", "listing_url", "status", "broker_email", "category",
  "bullets", "noi", "year_built", "broker_record", "brokers", "created_by",
  "created_date", "updated_date",
];
const CATEGORIES = new Set([
  "Shopping Centers", "Restaurants", "Coffee", "Banks", "Convenience Stores/Fuel",
  "Fitness", "General Retail", "Development/Speciality",
]);

const parseArray = (v) => {
  if (!v) return [];
  try {
    const parsed = JSON.parse(v);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const isBase44Url = (u) => /base44\.(com|app)|supabase\.co\/storage\/v1\/object\/public\/base44/i.test(u || "");

function toRow(src) {
  const row = {};
  for (const col of COLUMNS) {
    const v = src[col];
    if (v === undefined || v === "") continue;
    row[col] = v;
  }
  row.bullets = parseArray(src.bullets);
  row.brokers = parseArray(src.brokers);
  row.status = row.status === "sold" ? "sold" : "active";
  if (row.category && !CATEGORIES.has(row.category)) delete row.category;
  row.title ||= row.filename || "Untitled";
  row.filename ||= `${row.title}.html`;
  row.state ||= "";
  return row;
}

async function rehost(supabase, url, filename) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download failed (${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());
  const safe = (filename || url.split("/").pop() || "file").replace(/[^\w.\-]+/g, "_");
  const path = `imported/${crypto.randomUUID()}/${safe}`;
  const { error } = await supabase.storage.from("listings").upload(path, buf, {
    contentType: res.headers.get("content-type") || "application/octet-stream",
  });
  if (error) throw error;
  return supabase.storage.from("listings").getPublicUrl(path).data.publicUrl;
}

const rows = parseCsv(await readFile(csvPath, "utf8"));
console.log(`Read ${rows.length} properties from ${csvPath}`);

if (dryRun) {
  const sample = toRow(rows[0] || {});
  console.log("Dry run. First row would be imported as:\n", sample);
  console.log(`Base44-hosted files to copy: ${rows.filter((r) => isBase44Url(r.file_url)).length}`);
  process.exit(0);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

let ok = 0;
const failures = [];
for (const src of rows) {
  const row = toRow(src);
  try {
    if (isBase44Url(row.file_url)) row.file_url = await rehost(supabase, row.file_url, row.filename);
    if (isBase44Url(row.image_url)) row.image_url = await rehost(supabase, row.image_url);
    const { error } = await supabase.from("properties").insert(row);
    if (error) throw error;
    ok++;
    process.stdout.write(`\rImported ${ok}/${rows.length}`);
  } catch (err) {
    failures.push(`${row.title}: ${err.message}`);
  }
}
console.log(`\nDone. ${ok} imported, ${failures.length} failed.`);
failures.forEach((f) => console.log("  ✗", f));
