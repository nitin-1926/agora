/** The public address, used for canonical links, the sitemap and share images. */
export function siteUrl(): URL {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return new URL(process.env.NEXT_PUBLIC_APP_ORIGIN || (host ? `https://${host}` : "http://localhost:3000"));
}
