import Link from "next/link";
import deployments from "@/data/deployments.json";
import worstCase from "../../../evidence/worst_case_loss.json";

export const metadata = {
  title: "Rudder · Trust the rules, not the manager",
};

const tierLabels: Record<string, string> = {
  conservative: "Conservative",
  balanced: "Balanced",
  aggressive: "Aggressive",
};

const contracts = [
  { label: "Pool manager", address: deployments.poolManager },
  { label: "Strategy hook", address: deployments.rudderHook },
  { label: "Strategy registry", address: deployments.strategyRegistry },
  { label: "Vault factory", address: deployments.vaultFactory },
  { label: "Vault implementation", address: deployments.vaultImplementation },
  { label: "Vault migrator", address: deployments.vaultMigrator },
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="shell">
          <h1>Trust the rules, not the manager.</h1>
          <p>
            <span data-claim="RUD-002">
              A curator can move your Uniswap liquidity, but only inside limits published on-chain.
              A move beyond those limits reverts.
            </span>{" "}
            <span data-claim="RUD-001">Withdrawals do not wait on a price feed.</span>
          </p>
          <div className="button-row">
            <Link href="/try/" className="button">
              Try it in two minutes
            </Link>
            <Link href="/proof/" className="button-secondary">
              Try to break the rules
            </Link>
          </div>
          <dl className="stat-grid">
            {Object.entries(worstCase).map(([name, values]) => (
              <div className="stat" key={name} data-claim="RUD-029">
                <dt>Observed daily rebalance loss · {tierLabels[name] ?? name}</dt>
                <dd>
                  {values.ObservedBps}
                  <span className="unit">bps</span>
                </dd>
              </div>
            ))}
            <div className="stat" data-claim="RUD-001">
              <dt>Withdrawals that depend on a price feed</dt>
              <dd>0</dd>
            </div>
            <div className="stat" data-claim="RUD-002">
              <dt>Limits a curator cannot exceed</dt>
              <dd>7</dd>
            </div>
          </dl>
          <p className="lede mt-4" data-claim="RUD-029">
            Daily budget run over 86,400 seconds. Figures are accounting loss from rebalancing,
            not market drawdown.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="shell">
          <h2>What can go wrong</h2>
          <ul className="plain-list">
            <li>A fixed range stays put while price moves.</li>
            <li>A manager can move liquidity without a shared limit.</li>
            <li data-claim="RUD-001">An oracle outage should not hold an exit.</li>
          </ul>
        </div>
      </section>

      <section className="section">
        <div className="shell">
          <h2>What Rudder enforces</h2>
          <ul className="plain-list">
            <li data-claim="RUD-002">Published limits travel with the strategy on-chain.</li>
            <li data-claim="RUD-002">Every rebalance is checked before liquidity moves.</li>
            <li data-claim="RUD-001">Exits do not call the oracle or ask a curator.</li>
          </ul>
        </div>
      </section>

      <section className="section">
        <div className="shell">
          <h2>Use the system</h2>
          <ol className="plain-list">
            <li data-claim="RUD-001">Deposit into a vault and keep your shares.</li>
            <li data-claim="RUD-002">A curator steers the range inside published limits.</li>
            <li data-claim="RUD-002">An outside move reverts before it reaches the pool.</li>
            <li data-claim="RUD-005">Ranking compares the strategy with simply holding.</li>
            <li data-claim="RUD-001">You can exit at any time, including with a quiet price feed.</li>
          </ol>
          <div className="button-row">
            <Link href="/vaults/" className="button">
              Pick a curator
            </Link>
            <Link href="/for-curators/" className="button-secondary">
              For curators
            </Link>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="shell">
          <h2>Compare the choices</h2>
          <div className="plain-grid plain-grid--three">
            <article className="panel">
              <h3>Passive LP</h3>
              <p>One range stays in place while price moves.</p>
            </article>
            <article className="panel">
              <h3>Outside manager</h3>
              <p>A manager can set the range without a shared on-chain limit.</p>
            </article>
            <article className="panel">
              <h3>Rudder</h3>
              <p data-claim="RUD-002">
                Limits cover width, centre shift, interval, price impact, NAV loss and daily budget.
              </p>
              <p className="mt-2" data-claim="RUD-001">
                Exits do not read the price feed.
              </p>
            </article>
          </div>
          <p className="lede mt-4">
            Source: <Link href="/docs/prior-art/">prior art</Link> and{" "}
            <Link href="/docs/mandate/">mandate</Link>.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="shell">
          <h2>Contracts</h2>
          <div className="table-wrap">
            <table>
              <caption>Deployed addresses from contracts/deployments.json.</caption>
              <thead>
                <tr>
                  <th scope="col">Contract</th>
                  <th scope="col">Address</th>
                </tr>
              </thead>
              <tbody>
                {contracts.map((contract) => (
                  <tr key={contract.label}>
                    <td>{contract.label}</td>
                    <td className="mono">{contract.address}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </>
  );
}
