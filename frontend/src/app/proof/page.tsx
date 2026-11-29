import ProofPanel from "@/components/ProofPanel";

export const metadata = {
  title: "Try to break the rules",
  description: "Simulate a rebalance against a deployed vault without signing a transaction.",
};

export default function ProofPage() {
  return (
    <div className="pt-12 sm:pt-20">
      <h1 className="page-title">Try to break the rules.</h1>
      <p className="page-intro mt-4">
        Test a rebalance against a deployed vault on Unichain Sepolia. The call is simulated from
        your browser without a wallet signature; a rejection shows the exact revert data.
      </p>
      <div className="mt-12">
        <ProofPanel />
      </div>
    </div>
  );
}
