import { StationDetails } from "@/components/station-details";

export default async function StationPage({ params }: PageProps<"/stations/[id]">) {
  const { id } = await params;
  return <StationDetails id={id} />;
}
