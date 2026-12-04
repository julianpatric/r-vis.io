import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getProjectBySlug } from "../../../lib/cms";
import ProjectDetailClient from "./ProjectDetailClient";

const absolute = (url) =>
  url && url.startsWith("/") ? new URL(url, "https://r-vis.io").toString() : url;

export async function generateMetadata({ params }) {
  await connection();
  const { slug } = await params;
  const project = await getProjectBySlug(slug);

  if (!project) {
    return { title: "Project Not Found" };
  }

  const cover = absolute(project.cover);

  return {
    title: `${project.title} | ${project.client}`,
    description: project.description
      ? project.description
      : `${project.client} - ${project.title}, photographed by r-vis: Visual Communication for Architecture`,
    openGraph: {
      title: `${project.title} | ${project.client} | r—vis`,
      description: `${project.client} - ${project.title}, photographed by r-vis: Visual Communication for Architecture`,
      images: cover ? [{ url: cover }] : [],
      url: `https://r-vis.io/projects/${project.slug}`,
      siteName: "r—vis",
      locale: "en_US",
      type: "website",
    },
  };
}

export default async function ProjectPage({ params }) {
  await connection();
  const { slug } = await params;
  const project = await getProjectBySlug(slug);

  if (!project) {
    notFound();
  }

  return <ProjectDetailClient project={project} />;
}
