export const PRODUCT_IMAGE_BUCKET = "product-images";

function parseImageValue(value) {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string" || !value.trim()) return [];

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return [value];
  }
}

function pathFromUrl(value) {
  if (typeof value !== "string") return null;
  const markers = [
    `/storage/v1/object/public/${PRODUCT_IMAGE_BUCKET}/`,
    `/storage/v1/object/sign/${PRODUCT_IMAGE_BUCKET}/`,
    `/storage/v1/object/authenticated/${PRODUCT_IMAGE_BUCKET}/`,
  ];

  for (const marker of markers) {
    const markerIndex = value.indexOf(marker);
    if (markerIndex !== -1) {
      const path = value.slice(markerIndex + marker.length).split("?")[0];
      try {
        return decodeURIComponent(path);
      } catch {
        return path;
      }
    }
  }

  return value.startsWith("http") ? null : value;
}

export function normalizeProductImages(value, supabase) {
  return parseImageValue(value)
    .map((entry) => {
      const rawUrl = typeof entry === "string"
        ? entry
        : entry && (entry.url || entry.src || entry.publicUrl);
      const explicitPath = entry && typeof entry === "object" ? entry.path : null;
      const path = typeof explicitPath === "string" && explicitPath
        ? explicitPath
        : pathFromUrl(rawUrl);
      const url = typeof rawUrl === "string" && rawUrl.startsWith("http")
        ? rawUrl
        : path && supabase
          ? supabase.storage.from(PRODUCT_IMAGE_BUCKET).getPublicUrl(path).data.publicUrl
          : typeof rawUrl === "string"
            ? rawUrl
            : "";

      if (!url) return null;
      return {
        path,
        url,
        alt: entry && typeof entry === "object" && typeof entry.alt === "string"
          ? entry.alt
          : "",
      };
    })
    .filter(Boolean);
}

export function productImageStorageValue(image) {
  return image.path || image.url;
}
