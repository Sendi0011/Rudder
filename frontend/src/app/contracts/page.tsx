import type { Metadata } from "next";
import ContractsPanel from "@/components/ContractsPanel";

export const metadata: Metadata = {
  title: "Contracts",
  description: "Deployed addresses, ownership, bindings and price feed status for the Rudder contracts.",
};

export default function ContractsPage() {
  return (
    <div className="pt-12 sm:pt-20">
      <h1 className="page-title">Contracts.</h1>
      <p className="page-intro mt-4">
        Live chain reads with a recorded snapshot fallback. Only the hook owner can change the pause
        state; the factory binding is shown for verification.
      </p>
      <div className="mt-12">
        <ContractsPanel />
      </div>
    </div>
  );
}
