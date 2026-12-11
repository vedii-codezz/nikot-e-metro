import { HomeScreen } from "@/components/home-screen";

export default async function Home({ searchParams }: PageProps<"/">) {
  const { from } = await searchParams;
  return <HomeScreen initialFrom={typeof from === "string" ? from : undefined} />;
}
