import React, { useState } from "react";
import { variantFor, webpSrcSet, jpgUrl } from "@/lib/imageVariants";

// A listing photo. If optimized copies exist it renders
//   <picture>
//     <source type="image/webp" srcset="…320w, …640w, …">   ← modern browsers pick the right size
//     <img src="…960.jpg">                                  ← browsers without WebP get a JPEG
//   </picture>
// Otherwise (photo not optimized yet) it shows the original file.
// If an optimized file is ever missing, it quietly falls back to the original.
//
// loading: "lazy" for photos below the fold (the browser loads them as they scroll near),
//          "eager" for the first photos on screen. priority=true marks the most important one.
export default function ListingImage({ src, variants, sizes, alt = "", className = "", loading = "lazy", priority = false }) {
  const [broken, setBroken] = useState(false);
  const v = broken ? null : variantFor(variants, src);
  // `loading` must be set before `src`/`srcSet`: browsers decide whether to wait the moment
  // the address is set, so React has to apply it first (props are applied in order).
  const common = {
    loading: priority ? "eager" : loading,
    decoding: "async",
    ...(priority ? { fetchpriority: "high" } : {}),
    alt,
    className,
  };

  if (!v) return <img {...common} src={src} />;

  return (
    <picture>
      <source type="image/webp" srcSet={webpSrcSet(v)} sizes={sizes} />
      <img
        {...common}
        width={v.w || undefined}
        height={v.h || undefined}
        onError={() => setBroken(true)}
        src={jpgUrl(v) || src}
      />
    </picture>
  );
}
