import type { MetadataRoute } from "next";
import { env } from "@/config/env";

/** Index the storefront; keep accounts, checkout and dashboards out of search. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/supplier", "/cart", "/checkout", "/orders", "/account", "/wishlist", "/reviews", "/login", "/register", "/forgot-password", "/reset-password"],
      },
    ],
    sitemap: `${env.SITE_URL}/sitemap.xml`,
  };
}
