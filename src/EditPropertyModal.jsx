import React, { useState } from "react";
import { db } from "@/api/db";
import { CATEGORIES } from "@/lib/generateEmailIndexHtml";
import { formatPrice } from "@/lib/formatPrice";
import { Loader2, X } from "lucide-react";
import PropertyEmailDetails, { cleanEmailDetails } from "@/components/PropertyEmailDetails";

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

export default function EditPropertyModal({ property, onClose, onSaved }) {
  const [form, setForm] = useState({
    title: property.title || "",
    tag: property.tag || "",
    street: property.street || "",
    city: property.city || "",
    state: property.state || "",
    zip: property.zip || "",
    price: property.price || "",
    cap_rate: property.cap_rate || "",
    image_url: property.image_url || "",
    listing_url: property.listing_url || "",
    broker_email: property.broker_email || "",
    category: property.category || "",
    status: property.status || "active",
    bullets: property.bullets || [],
    noi: property.noi || "",
    year_built: property.year_built || "",
    broker_record: property.broker_record || "",
    brokers: property.brokers || [],
  });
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
      const updated = await db.Property.update(property.id, {
        title: form.title.trim(),
        tag: form.tag.trim(),
        street: form.street.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        zip: form.zip.trim(),
        price: formatPrice(form.price) || "",
        cap_rate: form.cap_rate.trim(),
        image_url: form.image_url.trim(),
        listing_url: form.listing_url.trim(),
        broker_email: form.broker_email.trim(),
        category: form.category.trim(),
        status: form.status,
        ...cleanEmailDetails(form),
      });
      onSaved && onSaved(updated);
      onClose();
    } catch (e2) {
      setErr(e2?.message || "Failed to update property.");
    } finally {
      setSubmitting(false);
    }
  };

  const field = (key, label, placeholder) => (
    <label className="text-sm">
      <span className="block font-semibold text-gray-700 mb-1">{label}</span>
      <input
        value={form[key]}
        onChange={set(key)}
        placeholder={placeholder}
        className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-red-500"
      />
    </label>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-gray-200 rounded-lg p-5 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-gray-900">Edit Property</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm sm:col-span-2">
            <span className="block font-semibold text-gray-700 mb-1">Title</span>
            <input
              value={form.title}
              onChange={set("title")}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-red-500"
            />
          </label>
          {field("tag", "Tag", "e.g. Retail NNN")}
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
          {field("street", "Street", "Street address")}
          {field("city", "City", "City")}
          {field("state", "State", "State")}
          {field("zip", "Zip", "Zip code")}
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
          {field("cap_rate", "Cap Rate", "e.g. 6.25%")}
          {field("image_url", "Image URL", "https://...")}
          {field("listing_url", "Listing URL", "https://farislee.com/listings...")}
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
          <label className="text-sm">
            <span className="block font-semibold text-gray-700 mb-1">Status</span>
            <select
              value={form.status}
              onChange={set("status")}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-red-500 bg-white"
            >
              <option value="active">Active</option>
              <option value="sold">Closed</option>
            </select>
          </label>
        </div>
        <PropertyEmailDetails
          form={form}
          onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
        />
        {err && <p className="text-sm text-red-600 mt-3">{err}</p>}
        <div className="flex gap-2 mt-5">
          <button
            type="submit"
            disabled={submitting}
            className="flex items-center gap-2 bg-red-600 text-white px-5 py-2.5 rounded-lg font-semibold text-sm hover:bg-red-700 transition-colors disabled:opacity-50"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Save Changes
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-lg font-semibold text-sm text-gray-600 border border-gray-300 hover:bg-gray-100 transition-colors"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}