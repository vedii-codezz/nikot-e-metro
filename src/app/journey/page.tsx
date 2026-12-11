import { JourneyScreen } from "@/components/journey-screen";

export default async function JourneyPage({ searchParams }: PageProps<"/journey">) {
  const { from, to } = await searchParams;
  return <JourneyScreen from={typeof from === "string" ? from : undefined} to={typeof to === "string" ? to : undefined} />;
}
