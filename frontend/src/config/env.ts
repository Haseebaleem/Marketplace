const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";

export const env = {
  /** Public address of this site, for canonical URLs, the sitemap and social cards. */
  SITE_URL: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  /** Public API base used by the browser. */
  API_URL: apiUrl,
  /** Server components may reach the API over an internal address (e.g. a Docker service). */
  SERVER_API_URL: process.env.API_INTERNAL_URL ?? apiUrl,
  /** Where /uploads/* is served: the API host without the /api/v1 suffix. */
  ASSET_URL: process.env.NEXT_PUBLIC_BACKEND_URL ?? apiUrl.replace(/\/api\/v\d+$/, ""),
};

/** Absolute URL for an uploaded file path such as /uploads/products/x.webp. */
export const assetUrl = (relative: string | null | undefined): string | null => {
  if (!relative) return null;
  if (/^https?:\/\//.test(relative)) return relative;
  return `${env.ASSET_URL}${relative}`;
};
