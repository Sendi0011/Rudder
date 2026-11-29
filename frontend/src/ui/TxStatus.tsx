import { ExplorerLink } from "./ExplorerLink";

export type TxStatusValue =
  | "idle"
  | "simulating"
  | "signing"
  | "pending"
  | "confirmed"
  | "failed";

export interface TxStatusProps {
  status: TxStatusValue;
  hash?: string;
  error?: string;
  explorerUrl?: string;
}

const LABELS: Record<TxStatusValue, string> = {
  idle: "Ready to start",
  simulating: "Checking the transaction",
  signing: "Waiting for your wallet",
  pending: "Waiting for the network",
  confirmed: "Transaction confirmed",
  failed: "Transaction did not complete",
};

export function TxStatus({ status, hash, error, explorerUrl }: TxStatusProps) {
  const shortHash = hash ? `${hash.slice(0, 6)}…${hash.slice(-4)}` : undefined;

  return (
    <div
      className={`ui-tx-status ui-tx-status--${status}`}
      role={status === "failed" ? "alert" : "status"}
    >
      <span className="ui-tx-status__mark" aria-hidden="true" />
      <div className="ui-tx-status__content">
        <p className="ui-tx-status__label">{LABELS[status]}</p>
        {shortHash ? (
          <div className="ui-tx-status__detail">
            {explorerUrl ? (
              <ExplorerLink href={explorerUrl}>
                <span className="ui-tx-status__hash">{shortHash}</span>
              </ExplorerLink>
            ) : (
              <span className="ui-tx-status__hash">{shortHash}</span>
            )}
          </div>
        ) : null}
        {error ? <p className="ui-tx-status__error">{error}</p> : null}
      </div>
    </div>
  );
}

export default TxStatus;
