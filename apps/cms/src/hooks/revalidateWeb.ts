import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  GlobalAfterChangeHook,
  PayloadRequest,
} from 'payload'

/**
 * Tell the public site (apps/web) to drop its cached CMS data.
 * The site tags every CMS fetch with "cms", so one call refreshes everything;
 * the content set is small enough that finer-grained tags aren't worth it.
 */
async function revalidateWeb(req: PayloadRequest) {
  const url = process.env.WEB_REVALIDATE_URL
  const secret = process.env.REVALIDATE_SECRET
  if (!url || !secret || req.context?.skipRevalidate) return

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-revalidate-secret': secret },
      body: JSON.stringify({ tags: ['cms'] }),
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) req.payload.logger.warn(`Site revalidation failed: HTTP ${res.status}`)
  } catch (err) {
    req.payload.logger.warn(`Site revalidation failed: ${(err as Error).message}`)
  }
}

export const revalidateAfterChange: CollectionAfterChangeHook = async ({ doc, req }) => {
  await revalidateWeb(req)
  return doc
}

export const revalidateAfterDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  await revalidateWeb(req)
  return doc
}

export const revalidateGlobalAfterChange: GlobalAfterChangeHook = async ({ doc, req }) => {
  await revalidateWeb(req)
  return doc
}
