import JudgePathPanel from "@/components/JudgePathPanel";

export const metadata = {
  title: "Try it in two minutes",
  description: "Mint test tokens, deposit, check a rejected rebalance and withdraw with a browser wallet.",
};

export default function TryPage() {
  return (
    <div className="pt-12 sm:pt-20">
      <h1 className="page-title">Try it in two minutes.</h1>
      <p className="page-intro mt-4">
        Start with the read-only simulation if you want a check before any wallet prompt. The steps
        here use test tokens on Unichain Sepolia; only your browser wallet signs writes, and the app
        holds no key. Reads try the live RPC first, then fall back to recorded chain state.
      </p>
      <div className="mt-12">
        <JudgePathPanel />
      </div>
    </div>
  );
}
