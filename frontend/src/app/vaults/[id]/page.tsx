import type { Metadata } from "next";
import VaultDetail from "@/components/VaultDetail";
import { snapshot } from "@/lib/snapshot";

export const dynamicParams = false;

export const metadata: Metadata = {
  title: "Vault detail",
  description: "Range history, published limits and recorded activity for one vault.",
};

export function generateStaticParams() {
  return snapshot.curators.map((entry) => ({ id: String(entry.id) }));
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="pt-12 sm:pt-16">
      <h1 className="page-title">{`Vault ${id}`}</h1>
      <p className="page-intro mt-3">
        Inspect the published limits, recorded activity and available actions for this vault.
      </p>
      <VaultDetail id={Number(id)} />
    </div>
  );
}
