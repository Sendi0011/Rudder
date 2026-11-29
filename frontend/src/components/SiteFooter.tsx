import Link from "next/link";
import deployments from "@/data/deployments.json";
import TxHistory from "./TxHistory";

const links = [
  { href: "/contracts/", label: "Contracts" },
  { href: "/for-curators/", label: "For curators" },
  { href: "/deposits/", label: "Your deposits" },
  { href: "/docs/", label: "Read the docs" },
  { href: "https://github.com/Sendi0011/Rudder", label: "GitHub" },
];

export default function SiteFooter() {
  const commit = deployments.deployedCommit ?? "";

  return (
    <footer className="site-footer">
      <div className="shell footer-inner">
        <nav aria-label="Footer navigation">
          <ul className="footer-links">
            {links.map((link) => (
              <li key={link.href}>
                {link.href.startsWith("http") ? (
                  <a href={link.href} rel="noreferrer" target="_blank">
                    {link.label}
                  </a>
                ) : (
                  <Link href={link.href}>{link.label}</Link>
                )}
              </li>
            ))}
          </ul>
        </nav>
        <TxHistory />
        <p className="footer-note">
          Rudder · Uniswap v4 strategy with published limits. No wallet key is
          held by this interface.
          {commit ? ` Deployed commit ${commit}.` : ""}
        </p>
      </div>
    </footer>
  );
}
