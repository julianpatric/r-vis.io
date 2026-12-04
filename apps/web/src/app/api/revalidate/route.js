import { revalidateTag } from "next/cache";

// Called by the CMS (apps/cms/src/hooks/revalidateWeb.ts) after content changes.
export async function POST(request) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret || request.headers.get("x-revalidate-secret") !== secret) {
    return Response.json({ ok: false }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const tags = Array.isArray(body.tags) && body.tags.length ? body.tags : ["cms"];
  for (const tag of tags) revalidateTag(tag);

  return Response.json({ ok: true, revalidated: tags });
}
