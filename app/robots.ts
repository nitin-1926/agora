import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/", "/api/prompts/*/cover"], disallow: ["/api/", "/dashboard", "/create", "/run", "/credits", "/payouts", "/keys"] },
    sitemap: new URL("/sitemap.xml", siteUrl()).href,
  };
}
