import Link from "next/link";
import worstCase from "../../../evidence/worst_case_loss.json";

export const metadata = {
  title: "Rudder · Trust the rules, not the manager",
};

const tierOrder = ["conservative", "balanced", "aggressive"] as const;

const tierLabels: Record<(typeof tierOrder)[number], string> = {
  conservative: "Conservative",
  balanced: "Balanced",
  aggressive: "Aggressive",
};

const pairs = [
  {
    problem: {
      title: "A fixed range goes stale.",
      copy: "Price moves. Liquidity stays where it was, and the position earns less from the new range.",
    },
    solution: {
      title: "A curator can steer.",
      copy: "The registered curator can move one range. Seven published limits are read from the registry on every rebalance.",
      claim: "RUD-002",
    },
  },
  {
    problem: {
      title: "Delegation can become “trust me.”",
      copy: "Without a shared on-chain limit, a manager can set a range no depositor agreed to.",
    },
    solution: {
      title: "Limits travel with the strategy.",
      copy: "Width, center shift, TWAP distance, interval, spot-versus-average deviation, NAV-loss floor and daily budget are public and checked.",
      claim: "RUD-002",
    },
  },
  {
    problem: {
      title: "A quiet price feed can trap an exit.",
      copy: "If a price feed is stale, old or failing, a manager-dependent exit can stall.",
    },
    solution: {
      title: "Exits do not require a live feed.",
      copy: "A withdrawal does not wait on a healthy feed or curator approval. A stale feed sets the performance fee to zero instead of blocking the exit.",
      claim: "RUD-001",
    },
  },
  {
    problem: {
      title: "A bad move should fail in public.",
      copy: "A range change that ignores the mandate should revert in the same transaction, not after a discussion.",
    },
    solution: {
      title: "Checks sit on the path.",
      copy: "Hook-gated adds reject out-of-limit ranges. Rebalances revert in the same transaction when a published check fails.",
      claim: "RUD-002",
    },
  },
  {
    problem: {
      title: "Rankings can reward size, not skill.",
      copy: "AUM and volume say where capital already sits, not how a strategy did against simply holding.",
    },
    solution: {
      title: "Ranking uses performance versus holding.",
      copy: "The registry scores return against a hold benchmark. AUM and volume never enter the score.",
      claim: "RUD-005",
    },
  },
];

const checkedFields = [
  "Range width",
  "Center shift",
  "TWAP distance",
  "Minimum interval",
  "Spot versus average",
  "NAV-loss floor",
  "Daily NAV-loss budget",
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="shell">
          <h1>Trust the rules, not the manager.</h1>
          <p>
            <span data-claim="RUD-002">
              A curator can steer one Uniswap v4 range, but seven published limits travel with the
              strategy on-chain. A move outside those checks reverts in the same transaction.
            </span>{" "}
            <span data-claim="RUD-001">An exit does not wait for a healthy price feed.</span>
          </p>
          <div className="button-row">
            <Link href="/try/" className="button">
              Try it in two minutes
            </Link>
            <Link href="/proof/" className="button-secondary">
              Try to break the rules
            </Link>
            <Link href="/vaults/" className="button-secondary">
              Pick a curator
            </Link>
          </div>
          <div className="hero-facts">
            <span data-claim="RUD-002">
              <strong className="numeric">7</strong> published limits
            </span>
            <span data-claim="RUD-001">
              <strong className="numeric">0</strong> feed-dependent exits
            </span>
            <span>Uniswap v4 · Unichain Sepolia</span>
          </div>
        </div>
      </section>

      <section className="section section--tight">
        <div className="shell stack-strip">
          <span className="section-label">Built with</span>
          <ul>
            <li>Uniswap v4</li>
            <li>Unichain Sepolia</li>
            <li>Foundry</li>
            <li>viem</li>
            <li>wagmi</li>
            <li>Next.js</li>
          </ul>
        </div>
      </section>

      <section className="section">
        <div className="shell">
          <h2>Delegation should not mean blind trust.</h2>
          <p className="lede">
            Each failure on the left has a check on the right. The limits are public, the checks are
            on-chain, and the result is readable by anyone.
          </p>
          <div className="pair-grid">
            <div className="pair-head" aria-hidden="true">
              <span>Problem</span>
              <span>Rudder&apos;s answer</span>
            </div>
            {pairs.map((pair, index) => (
              <div className="pair-row" key={pair.problem.title}>
                <div className="pair-cell pair-cell--problem" data-pair-problem>
                  <span className="pair-label">Problem</span>
                  <span className="pair-index numeric">{String(index + 1).padStart(2, "0")}</span>
                  <h3>{pair.problem.title}</h3>
                  <p>{pair.problem.copy}</p>
                </div>
                <div className="pair-cell pair-cell--solution" data-pair-solution>
                  <span className="pair-label">Rudder&apos;s answer</span>
                  <span className="pair-index numeric">{String(index + 1).padStart(2, "0")}</span>
                  <h3 data-claim={pair.solution.claim}>{pair.solution.title}</h3>
                  <p data-claim={pair.solution.claim}>{pair.solution.copy}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="shell">
          <h2>How it works</h2>
          <p className="lede">
            Four steps from a published mandate to an exit you control. No key is held by this
            interface; your wallet signs every write.
          </p>
          <ol className="steps-grid">
            <li className="step">
              <span className="step-index numeric">01</span>
              <h3>Publish the limits</h3>
              <p>
                A curator registers a strategy and its seven caps. Tightening is immediate. Loosening
                waits out a timelock.
              </p>
            </li>
            <li className="step">
              <span className="step-index numeric">02</span>
              <h3>Deposit and keep shares</h3>
              <p>
                Deposits mint vault shares. Your claim stays yours, and the hold basket used for fees
                travels with those shares.
              </p>
              <p className="step-note" data-claim="RUD-001">
                No wallet key is held here.
              </p>
            </li>
            <li className="step">
              <span className="step-index numeric">03</span>
              <h3>Steer and rebalance</h3>
              <p>
                The curator moves one range. The vault reads the published limits, checks the price
                against a TWAP and reverts a rebalance outside the mandate.
              </p>
            </li>
            <li className="step">
              <span className="step-index numeric">04</span>
              <h3>Exit or verify</h3>
              <p>
                Withdraw against your shares without waiting for a live feed. Inspect the limits,
                events and evidence, or simulate a rejected move before signing anything.
              </p>
            </li>
          </ol>
          <div className="how-panel">
            <h3>What the vault reads on every rebalance</h3>
            <ul className="check-list">
              {checkedFields.map((field) => (
                <li key={field} data-claim="RUD-002">
                  {field}
                </li>
              ))}
            </ul>
            <p className="lede">
              Protocol ceilings sit underneath the strategy&apos;s own caps. A per-day loss budget
              refills over time and cannot be spent twice.
            </p>
            <div className="button-row">
              <Link href="/for-curators/" className="button-secondary">
                For curators
              </Link>
              <Link href="/vaults/" className="button-secondary">
                Browse vaults
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="shell">
          <h2>Why Rudder</h2>
          <p className="lede">
            The useful kind of constraint: written down, readable, and enforced where the liquidity
            moves.
          </p>
          <div className="proof-grid">
            <article className="proof-card proof-card--wide">
              <span className="proof-kicker numeric">01 / Limits</span>
              <h3>Seven limits, one mandate.</h3>
              <p>
                The registry stores the full set for each strategy. Tightening takes effect at once;
                loosening is delayed so a depositor can react.
              </p>
              <ul className="chip-list" data-claim="RUD-002">
                {checkedFields.map((field) => (
                  <li key={field}>{field}</li>
                ))}
              </ul>
            </article>
            <article className="proof-card">
              <span className="proof-kicker numeric">02 / Fees</span>
              <h3>Fees follow outperformance.</h3>
              <p>
                A fee is charged only when the position beats holding the deposited assets at the
                TWAP. It is capped, crystallizes at withdrawal, and is zero on a stale feed.
              </p>
            </article>
            <article className="proof-card">
              <span className="proof-kicker numeric">03 / Exits</span>
              <h3>The feed cannot hold your exit.</h3>
              <p>
                Withdrawals are built to work with a stale, short or failing feed. No curator
                approval is needed to leave.
              </p>
            </article>
            <article className="proof-card proof-card--wide">
              <span className="proof-kicker numeric">04 / Proof</span>
              <h3>Rejections are inspectable.</h3>
              <p>
                Simulate a rejected rebalance without a signature. Read the limits, events, oracle
                state and local evidence. Every claim names an artifact and a command. No audit or
                profit guarantee is claimed.
              </p>
              <div className="button-row">
                <Link href="/proof/" className="button-secondary">
                  Simulate a rejection
                </Link>
                <Link href="/evidence/" className="button-secondary">
                  Read the evidence
                </Link>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="shell">
          <h2>By the numbers</h2>
          <p className="lede">
            Scope matters. These figures describe local checks and published limits, not live
            performance or market drawdown.
          </p>
          <dl className="stat-grid">
            {tierOrder.map((tier) => (
              <div className="stat" key={tier} data-claim="RUD-029">
                <dt>Observed daily rebalance loss · {tierLabels[tier]}</dt>
                <dd>
                  {worstCase[tier].ObservedBps}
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
            Daily budget run over 86,400 seconds. Figures are accounting loss from rebalancing, not
            market drawdown.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="shell">
          <h2>Compare the choices</h2>
          <div className="table-wrap">
            <table className="compare-table">
              <caption>What each setup lets a depositor expect.</caption>
              <thead>
                <tr>
                  <th scope="col">Question</th>
                  <th scope="col">Passive LP</th>
                  <th scope="col">Outside manager</th>
                  <th scope="col" className="is-rudder">
                    Rudder
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Who sets the range</th>
                  <td>No one after deposit.</td>
                  <td>A manager without a shared on-chain cap.</td>
                  <td className="is-rudder">A registered curator inside seven published limits.</td>
                </tr>
                <tr>
                  <th scope="row">What stops a bad move</th>
                  <td>There is no move to reject.</td>
                  <td>The manager&apos;s own process.</td>
                  <td className="is-rudder" data-claim="RUD-002">
                    Published checks revert the rebalance in the same transaction.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Exit with a quiet feed</th>
                  <td>Pool rules apply.</td>
                  <td>Can depend on manager and feed.</td>
                  <td className="is-rudder" data-claim="RUD-001">
                    No healthy feed or curator approval required.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Fees</th>
                  <td>No strategy fee.</td>
                  <td>Varies by arrangement.</td>
                  <td className="is-rudder">
                    Only on performance versus holding, capped, zero on a stale feed.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Ranking</th>
                  <td>No score.</td>
                  <td>Often AUM or volume.</td>
                  <td className="is-rudder" data-claim="RUD-005">
                    Return versus holding. AUM and volume never feed the score.
                  </td>
                </tr>
                <tr>
                  <th scope="row">What is inspectable</th>
                  <td>The position.</td>
                  <td>Depends on the manager.</td>
                  <td className="is-rudder">Limits, events, oracle state and local evidence.</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="lede mt-4">
            Source: <Link href="/docs/prior-art/">prior art</Link> and{" "}
            <Link href="/docs/mandate/">mandate</Link>. The prior-art set is searched, not global.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="shell">
          <h2>Explore Rudder</h2>
          <p className="lede">Start with a testnet wallet, or read the rules before you sign.</p>
          <div className="explore-grid">
            <Link href="/try/" className="explore-card">
              <span className="explore-index numeric">01</span>
              <h3>Try the flow</h3>
              <p>Mint test tokens, publish limits, deposit and make a bounded range move.</p>
            </Link>
            <Link href="/proof/" className="explore-card">
              <span className="explore-index numeric">02</span>
              <h3>Break a rule</h3>
              <p>Simulate a rejected rebalance without a wallet signature.</p>
            </Link>
            <Link href="/evidence/" className="explore-card">
              <span className="explore-index numeric">03</span>
              <h3>Read the evidence</h3>
              <p>See the local runs, their limits and the commands that reproduce them.</p>
            </Link>
            <Link href="/docs/" className="explore-card">
              <span className="explore-index numeric">04</span>
              <h3>Open documentation</h3>
              <p>The mechanism, the math, the known limitations and the claim index.</p>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
