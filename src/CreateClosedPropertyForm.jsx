import React, { useState } from "react";
import { db } from "@/api/db";
import { CATEGORIES } from "@/lib/generateEmailIndexHtml";
import { formatPrice } from "@/lib/formatPrice";
import { Loader2, Plus, X } from "lucide-react";

const BROKER_EMAILS = [
  "hsteffien@farislee.com",
  "tstrauss@farislee.com",
  "sriley@farislee.com",
  "nmiller@farislee.com",
  "cdepierro@farislee.com",
  "sdeyoung@farislee.com",
  "jconover@farislee.com",
  "dmaclellan@farislee.com",
  "glukosky@farislee.com",
];

const EMPTY = { title: "", city: "", state: "", price: "", category: "", image_url: "", broker_email: "" };

export default function CreateClosedPropertyForm({ onCreated }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState("");

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.state.trim()) {
      setErr("Title and state are required.");
      return;
    }
    setSubmitting(true);
    setErr("");
    try {
      await db.Property.create({
        title: form.title.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        price: formatPrice(form.price) || "",
        image_url: form.image_url.trim(),
        broker_email: form.broker_email.trim(),
        category: form.category.trim(),
        tag: "Closed Property",
        status: "sold",
        filename: `closed-${Date.now()}.html`,
      });
      setForm(EMPTY);
      setOpen(false);
      onCreated && (await onCreated());
    } catch (e2) {
      setErr(e2?.message || "Failed to create closed property.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 bg-green-700 text-white px-5 py-2.5 rounded-lg font-semibold text-sm hover:bg-green-800 transition-colors"
      >
        <Plus className="w-4 h-4" />
        New Closed Property
      </button>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="bg-white border border-gray-200 rounded-lg p-5 mb-6 shadow-sm"
    >
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-bold text-gray-900">New Closed Property</h2>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-gray-400 hover:text-gray-600"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm">
          <span className="block font-semibold text-gray-700 mb-1">Title</span>
          <input
            value={form.title}
            onChange={set("title")}
            placeholder="Property title"
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-red-500"
          />
        </label>
        <label className="text-sm">
          <span className="block font-semibold text-gray-700 mb-1">City</span>
          <input
            value={form.city}
            onChange={set("city")}
            placeholder="City"
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-red-500"
          />
        </label>
        <label className="text-sm">
          <span className="block font-semibold text-gray-700 mb-1">State</span>
          <input
            value={form.state}
            onChange={set("state")}
            placeholder="State"
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-red-500"
          />
        </label>
        <label className="text-sm">
          <span className="block font-semibold text-gray-700 mb-1">Price</span>
          <input
            value={form.price}
            onChange={set("price")}
            onBlur={() => form.price && setForm({ ...form, price: formatPrice(form.price) })}
            placeholder="$0,000,000"
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-red-500"
          />
        </label>
        <label className="text-sm">
          <span className="block font-semibold text-gray-700 mb-1">Category</span>
          <select
            value={form.category}
            onChange={set("category")}
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-red-500 bg-white"
          >
            <option value="">Select category…</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="block font-semibold text-gray-700 mb-1">Broker Email</span>
          <select
            value={form.broker_email}
            onChange={set("broker_email")}
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-red-500 bg-white"
          >
            <option value="">Select broker…</option>
            {BROKER_EMAILS.map((email) => (
              <option key={email} value={email}>{email}</option>
            ))}
          </select>
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="block font-semibold text-gray-700 mb-1">Image URL</span>
          <input
            value={form.image_url}
            onChange={set("image_url")}
            placeholder="https://..."
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-red-500"
          />
        </label>
      </div>
      {err && <p className="text-sm text-red-600 mt-3">{err}</p>}
      <div className="flex gap-2 mt-5">
        <button
          type="submit"
          disabled={submitting}
          className="flex items-center gap-2 bg-green-700 text-white px-5 py-2.5 rounded-lg font-semibold text-sm hover:bg-green-800 transition-colors disabled:opacity-50"
        >
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          Create Closed Property
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="px-5 py-2.5 rounded-lg font-semibold text-sm text-gray-600 border border-gray-300 hover:bg-gray-100 transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}