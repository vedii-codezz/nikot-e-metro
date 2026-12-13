import { JourneyScreen } from "@/components/journey-screen";

// The URL decides what this page shows, so navigating to it may wait for the server.
export const instant = false;

export default async function JourneyPage({ searchParams }: PageProps<"/journey">) {
  const { from, to } = await searchParams;
  return <JourneyScreen from={typeof from === "string" ? from : undefined} to={typeof to === "string" ? to : undefined} />;
}
