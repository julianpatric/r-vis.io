import { getProjectSlugs } from "../../lib/payload";

export const dynamic = "force-dynamic";

const baseUrl = "https://r-vis.io";

export default async function sitemap() {
  const staticPages = [
    { url: `${baseUrl}/`, changeFrequency: "weekly", priority: 1.0 },
    { url: `${baseUrl}/about`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/contact`, changeFrequency: "monthly", priority: 0.8 },
  ];

  const projects = await getProjectSlugs();

  return [
    ...staticPages,
    ...projects.map((p) => ({
      url: `${baseUrl}/projects/${p.slug}`,
      lastModified: new Date(p.updatedAt),
      changeFrequency: "monthly",
      priority: 0.9,
    })),
  ];
}
