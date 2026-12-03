import Link from "next/link";

export default function Logo({ className = "wordmark" }: { className?: string }) {
  return (
    <Link href="/" className={`${className} logo-image`} aria-label="Rudder home">
      <img src="/favicon.svg" alt="" width={28} height={28} />
      <span>Rudder</span>
    </Link>
  );
}
