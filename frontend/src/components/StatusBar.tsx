"use client";

import { useEffect, useState } from "react";
import { useBlockNumber } from "wagmi";
import { CHAIN_ID } from "@/lib/chain";
import { useChainData } from "@/lib/chainData";
import { readonlyNotice, useNetworkGuard } from "@/lib/network";

export default function StatusBar() {
  const { data } = useChainData();
  const { data: blockNumber } = useBlockNumber({ chainId: CHAIN_ID, watch: true });
  const { wrongChain, message } = useNetworkGuard();
  const [now, setNow] = useState(0);

  useEffect(() => {
    setNow(Math.floor(Date.now() / 1000));
    const timer = window.setInterval(() => setNow(Math.floor(Date.now() / 1000)), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const oracleAge = now ? now - data.oracle.lastTimestamp : 0;
  const oracleStale = oracleAge > data.oracle.maxAgeSeconds;
  const oracleLabel = !data.oracle.ready
    ? "Oracle not ready"
    : oracleStale
      ? "Oracle stale"
      : "Oracle ready";
  const notice = readonlyNotice(data.source, data.fallbackReason);

  return (
    <div className="status-bar">
      <div className="shell status-bar__inner">
        <span className="status-bar__item">Unichain Sepolia · {CHAIN_ID}</span>
        <span className="status-bar__item ui-numeric">
          Block {blockNumber ? `#${blockNumber.toString()}` : "--"}
        </span>
        <span className={`status-bar__item ${oracleStale ? "status-bar__alert" : ""}`}>
          {oracleLabel}
        </span>
        <span className="status-bar__item">
          {data.oracle.paused ? "Hook paused" : "Hook active"}
        </span>
        <span className="status-bar__notice">Testnet. Not audited.</span>
        {wrongChain && message ? (
          <span className="status-bar__alert">{message}</span>
        ) : null}
        {notice ? <span className="status-bar__alert">{notice}</span> : null}
      </div>
    </div>
  );
}
