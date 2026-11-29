import Link from "next/link";

export default function NotFound() {
  return (
    <section className="section">
      <p className="page-head__eyebrow">404</p>
      <h1 className="page-title">This page is not here</h1>
      <p className="page-intro">
        The address you opened does not match a page in this build. Check the
        navigation above or return to the vault list.
      </p>
      <div className="button-row">
        <Link href="/vaults/" className="button">
          Open vaults
        </Link>
        <Link href="/docs/" className="button-secondary">
          Read the docs
        </Link>
      </div>
    </section>
  );
}
