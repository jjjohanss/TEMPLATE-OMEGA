import React from "react";
import { DollarSign } from "lucide-react";
import ListingImage from "./ListingImage";
import { SIZES } from "@/lib/imageVariants";

// The single cover photo on a listing card (/listings, /listings-by-state).
// Only this one photo is downloaded; the rest are on the property page.
// eager: card is on screen when the page opens. priority: the very first card.
export default function ListingCardImage({ listing, eager = false, priority = false }) {
  const src = (Array.isArray(listing.images) && listing.images[0]) || listing.image_url;
  if (!src) {
    return (
      <div className="w-full h-full bg-gray-100 flex items-center justify-center">
        <DollarSign className="w-12 h-12 text-gray-300" />
      </div>
    );
  }
  return (
    <ListingImage
      src={src}
      variants={listing.image_variants}
      sizes={SIZES.listingCard}
      loading={eager ? "eager" : "lazy"}
      priority={priority}
      alt={listing.title || listing.address || ""}
      className="w-full h-full object-cover"
    />
  );
}
