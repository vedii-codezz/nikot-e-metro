import { NearestScreen } from "@/components/nearest-screen";

// The URL decides what this page shows, so navigating to it may wait for the server.
export const instant = false;

export default async function NearestPage({ searchParams }: PageProps<"/nearest">) {
  const { from } = await searchParams;
  return <NearestScreen from={typeof from === "string" ? from : undefined} />;
}
