import { getHomepage } from "../lib/cms";
import { connection } from "next/server";
import HomeClient from "./HomeClient";

export default async function Home() {
  await connection();
  const projects = await getHomepage();
  return <HomeClient projects={projects} />;
}
