import CuratorPage from "@/components/CuratorPage";

export const metadata = {
  title: "For curators",
  description: "Register a strategy and manage range limits with on-chain checks.",
};

export default function ForCuratorsPage() {
  return (
    <div className="pt-12 sm:pt-20">
      <h1 className="page-title">For curators.</h1>
      <p className="page-intro mt-4">
        Register a strategy, create its vault, and steer the range inside limits that
        depositors can read. Each change is checked on-chain before it moves liquidity.
      </p>
      <div className="mt-12">
        <CuratorPage />
      </div>
    </div>
  );
}
