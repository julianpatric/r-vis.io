import { getPayload } from 'payload'
import config from '@payload-config'

export const getPayloadClient = () => getPayload({ config })

type MediaDoc = {
  url?: string | null
  sizes?: Record<string, { url?: string | null } | undefined> | null
} | number | string | null | undefined

/** Resolve an upload field (populated at depth >= 1) to a URL, preferring a resized variant. */
export function mediaURL(media: MediaDoc, size?: 'card' | 'hero'): string | null {
  if (!media || typeof media !== 'object') return null
  return (size && media.sizes?.[size]?.url) || media.url || null
}

/** Same shape the old GROQ PROJECT_QUERY returned, so ProjectDetailClient stays unchanged. */
export async function getProjectBySlug(slug: string) {
  const payload = await getPayloadClient()
  const { docs } = await payload.find({
    collection: 'projects',
    where: { slug: { equals: slug } },
    depth: 1,
    limit: 1,
  })
  const p = docs[0]
  if (!p) return null
  return {
    title: p.title,
    client: p.client ?? null,
    description: p.description ?? null,
    cover: mediaURL(p.coverPhoto, 'hero'),
    images: (p.images ?? []).map((img) => ({
      url: mediaURL(img.image, 'card'),
      displayType: img.displayType ?? null,
      alt: img.alt ?? null,
    })),
    slug: p.slug,
    youtubeID: p.youtubeID ?? null,
    videoBgURL: mediaURL(p.videoBg),
    endtag: p.endtag ?? null,
    endtagLink: p.endtagLink ?? null,
  }
}

/** Same shape the old homepage GROQ query returned. */
export async function getHomepage() {
  const payload = await getPayloadClient()
  const home = await payload.findGlobal({ slug: 'homepage', depth: 1 })
  return {
    defaultHero: mediaURL(home.heroImage, 'hero'),
    images: (home.items ?? []).map((item) => ({
      url: mediaURL(item.image, 'card'),
      displayType: item.displayType ?? null,
      alt: item.alt ?? null,
      link: item.link ?? null,
      caption: item.caption ?? null,
    })),
  }
}

export async function getProjectSlugs() {
  const payload = await getPayloadClient()
  const { docs } = await payload.find({
    collection: 'projects',
    depth: 0,
    limit: 1000,
    pagination: false,
    select: { slug: true, updatedAt: true },
  })
  return docs.map((d) => ({ slug: d.slug, updatedAt: d.updatedAt }))
}
