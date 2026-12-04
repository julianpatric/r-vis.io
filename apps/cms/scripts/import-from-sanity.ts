/**
 * One-off import of Sanity content (project ke6tbdpi / production) into Payload.
 *
 *   npm run import:sanity
 *
 * Safe to rerun: media is matched by filename, projects are upserted by slug,
 * and the homepage global is overwritten.
 */
import fs from 'fs/promises'
import os from 'os'
import path from 'path'
import { createClient } from '@sanity/client'
import { getPayload } from 'payload'
import config from '../src/payload.config'

const sanity = createClient({
  projectId: 'ke6tbdpi',
  dataset: 'production',
  apiVersion: '2024-01-01',
  useCdn: false,
})

type SanityAsset = {
  _id: string
  url: string
  originalFilename?: string
  extension?: string
}
type SanityImage = {
  asset?: SanityAsset
  hotspot?: { x: number; y: number }
  displayType?: string
  alt?: string
  caption?: string
  link?: string
}
type SanityProject = {
  _id: string
  title?: string
  slug?: string
  client?: string
  description?: string
  coverPhoto?: SanityImage
  images?: SanityImage[]
  youtubeID?: string
  videoBg?: { asset?: SanityAsset }
  endtag?: string
  endtagLink?: string
}

const ASSET = `asset->{_id, url, originalFilename, extension}`
const QUERY = `*[_type == "project" && !(_id in path("drafts.**"))] | order(_createdAt asc){
  _id, title, "slug": slug.current, client, description,
  coverPhoto{hotspot, ${ASSET}},
  images[]{hotspot, displayType, alt, caption, link, ${ASSET}},
  youtubeID,
  videoBg{${ASSET}},
  endtag, endtagLink
}`

// Don't ping the site once per document; it's revalidated once at the end.
const SKIP = { skipRevalidate: true }
const HOMEPAGE_SLUG = 'homepage-items'
const DISPLAY_TYPES = new Set(['full-row', 'two-column', 'isolate'])

const payload = await getPayload({ config })
const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sanity-import-'))
const mediaCache = new Map<string, number>()
const stats = { mediaCreated: 0, mediaReused: 0, projectsCreated: 0, projectsUpdated: 0 }

/** Stable filename derived from the Sanity asset id, so reruns find the existing upload. */
const filenameFor = (asset: SanityAsset) => {
  const ext = asset.extension || path.extname(new URL(asset.url).pathname).slice(1) || 'bin'
  const hash = asset._id.split('-')[1] ?? asset._id
  const base = (asset.originalFilename ? path.parse(asset.originalFilename).name : 'asset')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return `${base || 'asset'}-${hash.slice(0, 8)}.${ext}`
}

async function importAsset(img: SanityImage | undefined, alt?: string): Promise<number | null> {
  const asset = img?.asset
  if (!asset?.url) return null
  const cached = mediaCache.get(asset._id)
  if (cached) return cached

  const filename = filenameFor(asset)
  const existing = await payload.find({
    collection: 'media',
    where: { filename: { equals: filename } },
    limit: 1,
    depth: 0,
  })
  if (existing.docs[0]) {
    mediaCache.set(asset._id, existing.docs[0].id)
    stats.mediaReused++
    return existing.docs[0].id
  }

  const res = await fetch(asset.url)
  if (!res.ok) throw new Error(`Download failed (${res.status}): ${asset.url}`)
  const filePath = path.join(tmpDir, filename)
  await fs.writeFile(filePath, Buffer.from(await res.arrayBuffer()))

  const doc = await payload.create({
    collection: 'media',
    filePath,
    context: SKIP,
    data: {
      alt: alt || undefined,
      ...(img?.hotspot ? { focalX: img.hotspot.x * 100, focalY: img.hotspot.y * 100 } : {}),
    },
  })
  await fs.rm(filePath)
  mediaCache.set(asset._id, doc.id)
  stats.mediaCreated++
  payload.logger.info(`  media: ${filename}`)
  return doc.id
}

const displayType = (v?: string) =>
  (v && DISPLAY_TYPES.has(v) ? v : 'full-row') as 'full-row' | 'two-column' | 'isolate'

const projects: SanityProject[] = await sanity.fetch(QUERY)
payload.logger.info(`Found ${projects.length} Sanity projects`)

for (const p of projects) {
  if (p.slug === HOMEPAGE_SLUG) {
    payload.logger.info('Importing homepage global')
    const items = []
    for (const img of p.images ?? []) {
      const image = await importAsset(img, img.alt)
      if (!image) continue
      items.push({
        image,
        displayType: displayType(img.displayType),
        alt: img.alt,
        caption: img.caption,
        link: img.link,
      })
    }
    await payload.updateGlobal({
      slug: 'homepage',
      context: SKIP,
      data: { heroImage: await importAsset(p.coverPhoto, p.title), items },
    })
    continue
  }

  if (!p.slug || !p.title) {
    payload.logger.warn(`Skipping ${p._id}: missing title or slug`)
    continue
  }

  payload.logger.info(`Importing project ${p.slug}`)
  const images = []
  for (const img of p.images ?? []) {
    const image = await importAsset(img, img.alt)
    if (!image) continue
    images.push({ image, displayType: displayType(img.displayType), alt: img.alt, caption: img.caption })
  }

  const data = {
    title: p.title,
    slug: p.slug,
    client: p.client,
    description: p.description,
    coverPhoto: await importAsset(p.coverPhoto, `${p.title}${p.client ? ` — ${p.client}` : ''}`),
    images,
    youtubeID: p.youtubeID,
    videoBg: await importAsset(p.videoBg),
    endtag: p.endtag,
    endtagLink: p.endtagLink,
  }

  const existing = await payload.find({
    collection: 'projects',
    where: { slug: { equals: p.slug } },
    limit: 1,
    depth: 0,
  })
  if (existing.docs[0]) {
    await payload.update({ collection: 'projects', id: existing.docs[0].id, data, context: SKIP })
    stats.projectsUpdated++
  } else {
    await payload.create({ collection: 'projects', data, context: SKIP })
    stats.projectsCreated++
  }
}

await fs.rm(tmpDir, { recursive: true, force: true })

if (process.env.WEB_REVALIDATE_URL && process.env.REVALIDATE_SECRET) {
  await fetch(process.env.WEB_REVALIDATE_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-revalidate-secret': process.env.REVALIDATE_SECRET },
    body: JSON.stringify({ tags: ['cms'] }),
  }).catch((err) => payload.logger.warn(`Site revalidation failed: ${err.message}`))
}
payload.logger.info(`Done: ${JSON.stringify(stats)}`)
process.exit(0)
