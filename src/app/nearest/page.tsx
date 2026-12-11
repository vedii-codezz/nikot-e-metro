import { NearestScreen } from "@/components/nearest-screen";

export default async function NearestPage({ searchParams }: PageProps<"/nearest">) {
  const { from } = await searchParams;
  return <NearestScreen from={typeof from === "string" ? from : undefined} />;
}
