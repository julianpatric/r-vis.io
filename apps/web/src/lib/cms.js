import "server-only";

/**
 * Read-only client for the Payload CMS REST API (apps/cms).
 *
 * CMS_INTERNAL_URL lets the server reach the CMS over the Docker network
 * (http://cms:3000); media URLs in the responses still use the CMS's public
 * origin (CMS_URL), so they work in the browser.
 */
const CMS_ORIGIN = (process.env.CMS_INTERNAL_URL || process.env.CMS_URL || "http://localhost:3001").replace(/\/$/, "");

// Cached until the CMS calls /api/revalidate after an edit; the time-based
// revalidate is only a safety net in case that call is missed.
const CACHE = { next: { tags: ["cms"], revalidate: 3600 } };

async function cmsFetch(path, params = {}) {
  const url = new URL(`/api${path}`, CMS_ORIGIN);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  const res = await fetch(url, CACHE);
  if (!res.ok) throw new Error(`CMS request failed: ${res.status} ${url.pathname}`);
  return res.json();
}

function mediaURL(media, size) {
  if (!media || typeof media !== "object") return null;
  return (size && media.sizes?.[size]?.url) || media.url || null;
}

/** Same shape the old Sanity query returned, so ProjectDetailClient is unchanged. */
export async function getProjectBySlug(slug) {
  const { docs } = await cmsFetch("/projects", {
    "where[slug][equals]": slug,
    depth: 1,
    limit: 1,
  });
  const p = docs?.[0];
  if (!p) return null;
  return {
    title: p.title,
    client: p.client ?? null,
    description: p.description ?? null,
    cover: mediaURL(p.coverPhoto, "hero"),
    images: (p.images ?? []).map((img) => ({
      url: mediaURL(img.image, "card"),
      displayType: img.displayType ?? null,
      alt: img.alt ?? null,
    })),
    slug: p.slug,
    youtubeID: p.youtubeID ?? null,
    videoBgURL: mediaURL(p.videoBg),
    endtag: p.endtag ?? null,
    endtagLink: p.endtagLink ?? null,
  };
}

export async function getHomepage() {
  const home = await cmsFetch("/globals/homepage", { depth: 1 });
  return {
    defaultHero: mediaURL(home.heroImage, "hero"),
    images: (home.items ?? []).map((item) => ({
      url: mediaURL(item.image, "card"),
      displayType: item.displayType ?? null,
      alt: item.alt ?? null,
      link: item.link ?? null,
      caption: item.caption ?? null,
    })),
  };
}

export async function getProjectSlugs() {
  const { docs } = await cmsFetch("/projects", {
    depth: 0,
    limit: 0,
    pagination: false,
    "select[slug]": true,
    "select[updatedAt]": true,
  });
  return docs.map((d) => ({ slug: d.slug, updatedAt: d.updatedAt }));
}
