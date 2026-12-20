#!/usr/bin/env node
/**
 * Imports your Base44 data export (JSON files) into Supabase, keeping the original IDs
 * so existing listing URLs keep working.
 *
 * Usage:
 *   SUPABASE_URL=... SUPABASE_SERVICE_KEY=... node scripts/import-data.mjs ./base44-export
 *
 * Expects (any subset): Broker.json  Listing.json  NewsStory.json  Subscriber.json  OmDownload.json
 * Import order matters little here (no foreign keys).
 */
import fs from "node:fs";
import path from "node:path";

const { SUPABASE_URL, SUPABASE_SERVICE_KEY } = process.env;
const dir = process.argv[2];
if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY || !dir) {
  console.error("Usage: SUPABASE_URL=... SUPABASE_SERVICE_KEY=... node scripts/import-data.mjs <export-folder>"); process.exit(1);
}

const MAP = {
  Broker:     { table: "brokers",      cols: ["id","slug","name","title","license","phone","email","image","thumbImage","bio","order","created_date","updated_date","created_by"] },
  Listing:    { table: "listings",     cols: ["id","title","address","city","state","zip","price","status","property_type","bedrooms","bathrooms","sqft","image_url","images","description","highlights","brokers","commission_rate","cap_rate","noi","year_built","listing_number","listed_date","closing_date","coe_psa","offers","om_url","latitude","longitude","created_date","updated_date","created_by"] },
  NewsStory:  { table: "news_stories", cols: ["id","title","slug","publish_date","image_url","excerpt","body","category","published","homepage","tagline","sale_price","sqft","city","state","created_date","updated_date","created_by"] },
  Subscriber: { table: "subscribers",  cols: ["id","first_name","last_name","email","phone","company","job_title","om_downloads","created_date","updated_date","created_by"] },
  OmDownload: { table: "om_downloads", cols: ["id","subscriber_email","listing_id","listing_address","listing_title","created_date","updated_date","created_by"] },
};

for (const [entity, { table, cols }] of Object.entries(MAP)) {
  const file = path.join(dir, `${entity}.json`);
  if (!fs.existsSync(file)) { console.log(`- skipping ${entity} (no ${entity}.json)`); continue; }
  const rows = JSON.parse(fs.readFileSync(file, "utf8")).map((r) => {
    const o = {};
    for (const c of cols) if (r[c] !== undefined && r[c] !== "") o[c] = r[c];
    return o;
  });
  for (let i = 0; i < rows.length; i += 200) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_SERVICE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
        "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify(rows.slice(i, i + 200)),
    });
    if (!res.ok) { console.error(`✗ ${entity}: ${res.status} ${await res.text()}`); process.exit(1); }
  }
  console.log(`✓ ${entity}: ${rows.length} rows -> ${table}`);
}
