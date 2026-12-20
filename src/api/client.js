// Drop-in replacement for the old Base44 SDK, backed by Supabase.
// Keeps the same call shapes the app already uses:
//   api.entities.Listing.list("-created_date", 200)
//   api.entities.Listing.filter({ status: "active" }, "-price", 10)
//   api.entities.Listing.create(data) / update(id, data) / delete(id)
//   api.integrations.Core.UploadFile({ file })  -> { file_url }
//   api.functions.invoke("getTreasuryRates", {}) -> { data }
import { supabase } from "./supabaseClient";

const TABLES = {
  Broker: "brokers",
  Listing: "listings",
  NewsStory: "news_stories",
  Subscriber: "subscribers",
  OmDownload: "om_downloads",
  NdaRequest: "nda_requests",
  TeamMember: "team_members",
};

// Base44-style sort string: "-created_date" = descending, "order" = ascending
function applySort(q, sort) {
  if (!sort || typeof sort !== "string") return q;
  const desc = sort.startsWith("-");
  const col = desc ? sort.slice(1) : sort;
  return q.order(col, { ascending: !desc });
}

function unwrap({ data, error }) {
  if (error) {
    // Row Level Security blocked the write (no/expired admin session)
    if (error.code === "PGRST116" || error.code === "42501") {
      throw new Error("Permission denied. Sign out, sign back in as the admin user, and try again.");
    }
    throw new Error(error.message || "Database error");
  }
  return data;
}

// Dashboard forms send "" for empty boxes; Postgres rejects "" for number/date columns.
// Treat empty strings as NULL, and drop undefined values.
function clean(data) {
  const out = {};
  for (const [k, v] of Object.entries(data || {})) {
    if (v === undefined) continue;
    out[k] = v === "" ? null : v;
  }
  return out;
}

function makeEntity(table) {
  return {
    async list(sort, limit) {
      let q = supabase.from(table).select("*");
      q = applySort(q, sort);
      if (limit) q = q.limit(limit);
      return unwrap(await q);
    },

    // filter(query, sort, limit)  OR  filter(query, { sort, limit })
    async filter(query = {}, sortOrOpts, limit) {
      let sort = sortOrOpts;
      if (sortOrOpts && typeof sortOrOpts === "object") {
        sort = sortOrOpts.sort;
        limit = sortOrOpts.limit ?? limit;
      }
      let q = supabase.from(table).select("*");
      for (const [key, value] of Object.entries(query)) {
        if (value === null) q = q.is(key, null);
        else if (Array.isArray(value)) q = q.in(key, value);
        else q = q.eq(key, value);
      }
      q = applySort(q, sort);
      if (limit) q = q.limit(limit);
      return unwrap(await q);
    },

    async get(id) {
      return unwrap(await supabase.from(table).select("*").eq("id", id).maybeSingle());
    },

    async create(data) {
      return unwrap(await supabase.from(table).insert(clean(data)).select().single());
    },

    async update(id, data) {
      // strip fields the database manages itself
      const { id: _id, created_date, updated_date, created_by, ...rest } = data;
      return unwrap(await supabase.from(table).update(clean(rest)).eq("id", id).select().single());
    },

    async delete(id) {
      const rows = unwrap(await supabase.from(table).delete().eq("id", id).select());
      if (!rows || rows.length === 0) {
        throw new Error("Nothing was deleted. Sign out, sign back in as the admin user, and try again.");
      }
      return { success: true };
    },
  };
}

const entities = Object.fromEntries(Object.entries(TABLES).map(([name, t]) => [name, makeEntity(t)]));

// Public sign-up helpers (call SECURITY DEFINER SQL functions so visitors never read the subscriber list)
// Whether the database has the image_variants column yet (migration 007). Checked once.
let variantsColumn;
entities.Listing.supportsImageVariants = () => {
  variantsColumn ??= supabase.from("listings").select("image_variants").limit(1)
    .then(({ error }) => !error)
    .catch(() => false);
  return variantsColumn;
};

// Public summary of a sold or pending listing (see migration 006), or null.
// Returns null too if that migration hasn't been run yet, so the page falls back to "not found".
entities.Listing.closedSummary = async (id) => {
  const { data, error } = await supabase.rpc("listing_closed_summary", { p_id: id });
  if (error) {
    console.warn("listing_closed_summary:", error.message);
    return null;
  }
  return data ? { ...data, closed: true } : null;
};

entities.Subscriber.exists = async (email) =>
  unwrap(await supabase.rpc("subscriber_exists", { p_email: email }));

// "verified" | "unverified" (signed up, email not confirmed yet) | "none" (migration 016).
entities.Subscriber.status = async (email) =>
  unwrap(await supabase.rpc("subscriber_status", { p_email: email }));

entities.Subscriber.signup = async (form) =>
  unwrap(
    await supabase.rpc("subscriber_signup", {
      p_first_name: form.first_name,
      p_last_name: form.last_name,
      p_email: form.email,
      p_phone: form.phone || null,
      p_company: form.company || null,
      p_job_title: form.job_title || null,
    })
  );

entities.OmDownload.log = async ({ subscriber_email, listing_id, listing_address, listing_title }) =>
  unwrap(
    await supabase.rpc("log_om_download", {
      p_email: subscriber_email,
      p_listing_id: listing_id,
      p_listing_address: listing_address || "",
      p_listing_title: listing_title || "",
    })
  );

// NDA-gated OMs: visitors talk to the "nda" Edge Function, never to the tables directly.
async function callNda(body) {
  const { data, error } = await supabase.functions.invoke("nda", { body });
  if (error) {
    let message = "Something went wrong. Please try again.";
    let status;
    try {
      const b = await error.context?.json?.();
      if (b?.error) message = b.error;
      status = b?.status;
    } catch {
      /* keep default */
    }
    throw Object.assign(new Error(message), { status });
  }
  return data;
}

const nda = {
  sign: (listingId, form, recaptchaToken) =>
    callNda({ action: "sign", listing_id: listingId, recaptcha_token: recaptchaToken, ...form }),
  status: (token) => callNda({ action: "status", token }),
  download: (token) => callNda({ action: "download", token }),
  sendLink: (listingId, email) => callNda({ action: "send-link", listing_id: listingId, email }),
  // Non-NDA listings: a 5-minute download link for someone who has signed up.
  omLink: (listingId, email) => callNda({ action: "om", listing_id: listingId, email }),
  // Website sign-up: new emails get a "Confirm" link first -> { status: "verified" | "check_email" }.
  register: (form, listingId, recaptchaToken) =>
    callNda({ action: "register", ...form, listing_id: listingId || null, recaptcha_token: recaptchaToken }),
  resendVerification: (email) => callNda({ action: "resend-verification", email }),
  verify: (token) => callNda({ action: "verify", token }),
};

const FUNCTIONS = {
  getTreasuryRates: "get-treasury-rates",
  verifyRecaptcha: "verify-recaptcha",
};

const functions = {
  async invoke(name, body = {}) {
    const { data, error } = await supabase.functions.invoke(FUNCTIONS[name] ?? name, { body });
    if (error) throw error;
    return { data };
  },
};

const integrations = {
  Core: {
    async UploadFile({ file }) {
      const ext = (file.name.split(".").pop() || "bin").toLowerCase();
      const path = `${new Date().getFullYear()}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("uploads").upload(path, file, {
        cacheControl: "31536000",
        contentType: file.type || undefined,
      });
      if (error) throw error;
      const { data } = supabase.storage.from("uploads").getPublicUrl(path);
      return { file_url: data.publicUrl };
    },
    // Optimized photo copies (see src/lib/imageOptimizer.js). Never change once uploaded,
    // so browsers and the CDN may cache them for a year.
    async UploadVariant({ path, blob, contentType }) {
      const { error } = await supabase.storage.from("uploads").upload(path, blob, {
        cacheControl: "31536000",
        contentType,
        upsert: true,
      });
      if (error) throw error;
      return supabase.storage.from("uploads").getPublicUrl(path).data.publicUrl;
    },
    // NDA OMs go to the PRIVATE "nda-oms" bucket: no public link exists.
    async UploadPrivateOm({ file }) {
      const safeName = file.name.replace(/[^\w.\-]+/g, "_");
      const path = `${crypto.randomUUID()}/${safeName}`;
      const { error } = await supabase.storage.from("nda-oms").upload(path, file, {
        contentType: file.type || "application/pdf",
      });
      if (error) throw error;
      return { path, filename: file.name };
    },
  },
};

const auth = {
  async me() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw Object.assign(new Error("Not authenticated"), { status: 401 });
    return { ...user, role: user.app_metadata?.role ?? "user" };
  },
  async signIn(email, password) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  },
  async logout() {
    await supabase.auth.signOut();
  },
};

// News lists without the story text, so long lists stay small.
const NEWS_LIST_COLUMNS = "id,slug,title,publish_date,image_url,excerpt,category,state,published,homepage,created_date,updated_date";
const news = {
  // One page of published stories, newest first, plus the total count.
  // state: two-letter code to list only that state's stories.
  async publishedPage({ offset = 0, limit = 9, state } = {}) {
    let q = supabase
      .from("news_stories")
      .select(NEWS_LIST_COLUMNS, { count: "exact" })
      .eq("published", true);
    if (state) q = q.eq("state", state);
    const { data, error, count } = await q
      .order("publish_date", { ascending: false })
      .order("created_date", { ascending: false })
      .range(offset, offset + limit - 1);
    if (error) throw error;
    return { rows: data || [], total: count || 0 };
  },
  // Dashboard list (all stories, any status).
  async adminList() {
    const { data, error } = await supabase
      .from("news_stories")
      .select(NEWS_LIST_COLUMNS)
      .order("publish_date", { ascending: false })
      .order("created_date", { ascending: false })
      .limit(5000);
    if (error) throw error;
    return data || [];
  },
  // How many published stories each state has: [{ state: "CA", stories: 217 }] (migration 009).
  async stateCounts() {
    const { data, error } = await supabase.from("news_state_counts").select("state,stories");
    if (error) throw error;
    return data || [];
  },
  // For the WordPress import: what's already here (needs migration 008).
  async importIndex() {
    const { data, error } = await supabase.from("news_stories").select("id,title,slug,wordpress_id").limit(10000);
    if (error) throw error;
    return data || [];
  },
};

// Constant Contact connection (Edge Function "constant-contact"; admins only).
const constantContact = {
  async call(action, extra = {}) {
    const { data, error } = await supabase.functions.invoke("constant-contact", { body: { action, ...extra } });
    if (error) {
      let message = error.message || "Something went wrong";
      try {
        const b = await error.context?.json?.();
        if (b?.error) message = b.error;
      } catch { /* keep default */ }
      if (/Failed to send a request|not found|404/i.test(message)) {
        message = "The constant-contact function isn't deployed yet (Supabase > Edge Functions).";
      }
      throw new Error(message);
    }
    return data;
  },
};

// Buildout sync and "Make OMs private" (Edge Function "buildout"; admins only).
const buildout = {
  async call(action, extra = {}) {
    const { data, error } = await supabase.functions.invoke("buildout", { body: { action, ...extra } });
    if (error) {
      let message = error.message || "Something went wrong";
      const status = error.context?.status;
      let fromFunction = false;
      try {
        const b = await error.context?.json?.();
        if (b?.error) { message = b.error; fromFunction = true; }
      } catch { /* keep default */ }
      if (status === 404 || /Failed to send a request/i.test(message)) {
        message = "The buildout function isn't deployed yet (Supabase > Edge Functions).";
      } else if (!fromFunction) {
        // No answer from the function itself: Supabase stopped it (time or memory limit).
        message = `Supabase stopped the sync before it finished${status ? ` (status ${status})` : ""}.`;
      }
      throw Object.assign(new Error(message), { status, temporary: !fromFunction && status !== 404 });
    }
    return data;
  },
};

// Industry Insights page: the newest stories from outside news feeds, read by the
// "industry-insights" Edge Function (browsers can't read other sites' feeds directly).
async function industryInsights() {
  const { data, error } = await supabase.functions.invoke("industry-insights", { method: "GET" });
  if (error) throw error;
  return data;
}

export const api = { entities, functions, integrations, auth, nda, news, constantContact, buildout, industryInsights };
