"use client";

import { useState } from "react";
import { Button, EmptyState, TxStatus } from "@/ui";
import { useTransactionFlow } from "@/lib/transactions";

export default function TxHistory() {
  const { history } = useTransactionFlow();
  const [open, setOpen] = useState(false);

  return (
    <div className="tx-history">
      <Button
        variant="quiet"
        size="sm"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        {open ? "Hide recent actions" : `Recent actions (${history.length})`}
      </Button>
      {open ? (
        <div className="tx-history__panel">
          {history.length === 0 ? (
            <EmptyState
              title="No wallet actions yet"
              description="Actions from this browser appear here after you sign them."
            />
          ) : (
            <ul className="tx-history__list">
              {history.map((record) => (
                <li key={`${record.hash ?? record.timestamp}-${record.functionName}`}>
                  <p className="tx-history__label">{record.functionName}</p>
                  <TxStatus
                    status={record.status}
                    {...(record.hash ? { hash: record.hash } : {})}
                    {...(record.explorerUrl ? { explorerUrl: record.explorerUrl } : {})}
                    {...(record.error ? { error: record.error } : {})}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
