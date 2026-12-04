import { getHomepage } from "../../lib/payload";
import HomeClient from "./HomeClient";

// Content is edited in Payload; render on request so edits show up immediately
// and the Docker build doesn't need a database connection.
export const dynamic = "force-dynamic";

export default async function Home() {
  const projects = await getHomepage();
  return <HomeClient projects={projects} />;
}
