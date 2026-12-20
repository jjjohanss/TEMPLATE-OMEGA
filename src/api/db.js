import { supabase } from "@/api/supabaseClient";

const unwrap = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};

// Same call shapes the app used with Base44 (`list("-created_date", 500)`, etc.)
// so page code only needed its import changed.
const makeTable = (table) => ({
  async list(sort = "-created_date", limit = 500) {
    const desc = sort.startsWith("-");
    const column = desc ? sort.slice(1) : sort;
    return unwrap(
      await supabase.from(table).select("*").order(column, { ascending: !desc }).limit(limit)
    );
  },
  async create(values) {
    const { data: { user } } = await supabase.auth.getUser();
    return unwrap(
      await supabase
        .from(table)
        .insert({ ...values, created_by: user?.email ?? null })
        .select()
        .single()
    );
  },
  async update(id, values) {
    return unwrap(await supabase.from(table).update(values).eq("id", id).select().single());
  },
  async delete(id) {
    unwrap(await supabase.from(table).delete().eq("id", id));
  },
});

export const db = {
  Property: makeTable("properties"),
};

// Replaces Base44's integrations.Core.UploadFile: stores the file in the
// public "listings" bucket and returns its public URL.
export async function uploadListingFile(file) {
  const safeName = file.name.replace(/[^\w.\-]+/g, "_");
  const path = `${crypto.randomUUID()}/${safeName}`;
  unwrap(
    await supabase.storage.from("listings").upload(path, file, {
      contentType: file.type || "text/html",
      upsert: false,
    })
  );
  const { data } = supabase.storage.from("listings").getPublicUrl(path);
  return { file_url: data.publicUrl };
}

// Replaces Base44's integrations.Core.InvokeLLM via the parse-listing Edge Function.
export async function invokeLLM({ prompt, response_json_schema }) {
  const { data, error } = await supabase.functions.invoke("parse-listing", {
    body: { prompt, response_json_schema },
  });
  if (error) {
    let message = error.message;
    try {
      const body = await error.context?.json?.();
      if (body?.error) message = body.error;
    } catch {
      /* keep default message */
    }
    throw new Error(message);
  }
  return data;
}
