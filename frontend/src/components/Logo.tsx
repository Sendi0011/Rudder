import { existsSync } from "node:fs";
import path from "node:path";
import Link from "next/link";

const brandDir = path.join(process.cwd(), "public", "brand");
const candidates = ["logo.svg", "logo.png"] as const;
const brandFile = candidates.find((name) => existsSync(path.join(brandDir, name)));

export default function Logo({ className = "wordmark" }: { className?: string }) {
  if (!brandFile) {
    return (
      <Link href="/" className={className} aria-label="Rudder home">
        Rudder
      </Link>
    );
  }

  return (
    <Link href="/" className={`${className} logo-image`} aria-label="Rudder home">
      <img src={`/brand/${brandFile}`} alt="Rudder" width={96} height={28} />
    </Link>
  );
}
