import DepositsPanel from "@/components/DepositsPanel";

export const metadata = {
  title: "Your deposits",
  description: "Shares, cost basis, current value and return vs holding for the connected wallet.",
};

export default function DepositsPage() {
  return (
    <div className="pt-12 sm:pt-20">
      <h1 className="page-title">Your deposits.</h1>
      <p className="page-intro mt-4">
        Review what you deposited into each vault and what a withdrawal would return. Every change is
        signed by your wallet.
      </p>
      <div className="mt-12 border-t border-rule pt-8">
        <DepositsPanel />
      </div>
    </div>
  );
}
