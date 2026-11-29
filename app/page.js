import ThreadLanding from "../components/ThreadLanding";
import { createClient } from "../lib/supabase/server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  try {
    const supabase = await createClient();
    const { data } = await supabase.rpc("get_storefront_settings");
    const name = String(data?.store_name || "ORVYNE").trim() || "ORVYNE";
    const description = String(data?.store_description || "ORVYNE jewellery.").trim() || "ORVYNE jewellery.";
    return {
      title: `${name} | Jewellery`,
      description,
      openGraph: { type: "website", title: `${name} | Jewellery`, description },
    };
  } catch {
    return { title: "ORVYNE | Jewellery", description: "ORVYNE jewellery." };
  }
}

export default function HomePage() {
  return <ThreadLanding />;
}
