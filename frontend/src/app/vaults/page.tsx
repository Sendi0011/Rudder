import VaultTable from "@/components/VaultTable";

export const metadata = {
  title: "Pick a vault",
  description: "Compare published limits, return vs holding, and deposits across vaults.",
};

export default function VaultsPage() {
  return (
    <div className="pt-12 sm:pt-16">
      <h1 className="page-title">Pick a vault.</h1>
      <div className="mt-10 border-t border-rule pt-8">
        <VaultTable />
      </div>
    </div>
  );
}
