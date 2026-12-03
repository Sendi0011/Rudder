import { execFileSync } from "node:child_process";
import { readdirSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const contentDir = path.resolve(here, "../content");

function git(args) {
  return execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function normalizeRepoUrl(url) {
  return url
    .trim()
    .replace(/^git@github.com:/, "https://github.com/")
    .replace(/\.git$/, "")
    .replace(/\/$/, "");
}

function resolveOrigin() {
  if (process.env.DOCS_REPO_URL) return normalizeRepoUrl(process.env.DOCS_REPO_URL);
  try {
    return normalizeRepoUrl(git(["remote", "get-url", "origin"]));
  } catch {
    // Vercel's build checkout has no git remote.
  }
  const owner = process.env.VERCEL_GIT_REPO_OWNER;
  const slug = process.env.VERCEL_GIT_REPO_SLUG;
  if (owner && slug) return `https://github.com/${owner}/${slug}`;
  return "https://github.com/Sendi0011/Rudder";
}

const sourceRef = process.env.DOCS_SOURCE_REF || "main";
const origin = resolveOrigin();

const groups = {
  Start: ["index", "how-it-works", "glossary", "demo", "video", "mandate", "claims"],
  Design: ["architecture", "prior-art", "adr/adr-001-architecture", "adr/adr-002-oracle-and-rebalance-swap", "adr/adr-003-protocol-nav-loss-floor", "adr/adr-004-daily-loss-budget"],
  Assurance: ["evidence", "threat-model", "known-limitations", "review-findings", "feedback", "open-questions"],
  Deployment: ["deployments", "changelog"],
};

const sources = new Map();
sources.set("index", { file: "README.md", source: "README.md" });
sources.set("how-it-works", { file: "docs/ARCHITECTURE.md", source: "docs/ARCHITECTURE.md" });
for (const file of readdirSync(path.join(root, "docs"))) {
  if (!file.endsWith(".md") || file === "FRONTEND.md") continue;
  const slug = file.replace(/\.md$/, "").toLowerCase();
  sources.set(slug, { file: `docs/${file}`, source: `docs/${file}` });
}
for (const file of readdirSync(path.join(root, "docs/adr"))) {
  if (!file.endsWith(".md")) continue;
  const slug = `adr/${file.replace(/\.md$/, "").toLowerCase()}`;
  sources.set(slug, { file: `docs/adr/${file}`, source: `docs/adr/${file}` });
}

const glossary = `# Glossary

- **Curator**: the address allowed to change one strategy's range inside the published envelope.
- **Envelope**: the on-chain limits on range width, center shift, TWAP distance, rebalance interval, price impact and NAV loss.
- **TWAP**: time-weighted average price from the pool oracle. The vault compares spot and TWAP before moving liquidity.
- **Rebalance**: a curator's change of the lower and upper tick of a vault's liquidity range.
- **NAV loss**: the measured cost of a rebalance versus holding the previous basket, expressed in basis points.
- **Hold basket**: the token amounts the vault tracks per share so deposits, exits and fees do not dilute other depositors.
- **Alpha**: the curator's measured performance score. It is recorded on-chain and is not a promise of future returns.
- **LP**: a liquidity provider who deposits into a curator vault and keeps ownership of the shares.

This page is part of the rendered frontend docs. It has no separate source file in the repository.
`;

function titleOf(markdown, fallback) {
  const match = markdown.match(/^#\s+(.+)$/m) || markdown.match(/<h1[^>]*>\s*([^<]+?)\s*<\/h1>/i);
  return match?.[1]?.trim() || fallback;
}

function rewrite(markdown, source) {
  let output = markdown.replace(/(!?)\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (whole, bang, label, target) => {
    if (/^https?:\/\//.test(target) || target.startsWith("#") || target.startsWith("mailto:")) return whole;
    const clean = target.split("#")[0];
    const hash = target.includes("#") ? `#${target.split("#")[1]}` : "";
    if (bang && clean.startsWith("frontend/public/")) {
      return `![${label}](/${path.posix.basename(clean)}${hash})`;
    }
    const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(source), clean));
    const slug = resolved.replace(/\.md$/, "").replace(/^docs\//, "").replace(/^README$/, "index").toLowerCase();
    if (sources.has(slug) && clean.endsWith(".md")) {
      return `${bang}[${label}](/docs/${slug}/${hash})`;
    }
    if (clean.endsWith(".md")) {
      return `${bang}[${label}](${origin}/blob/${sourceRef}/${resolved}${hash})`;
    }
    return `${bang}[${label}](${origin}/raw/${sourceRef}/${resolved}${hash})`;
  });

  output = output
    .replace(/<!--\s*claim:RUD-\d+\s*-->/g, "")
    .replace(/claim:RUD-\d+/g, "")
    .replace(/[ \t]+$/gm, "");

  return `${output.trimEnd()}\n\n---\n\nRendered from commit ref ${sourceRef} · [View source](${origin}/blob/${sourceRef}/${source})\n`;
}

rmSync(contentDir, { recursive: true, force: true });
mkdirSync(contentDir, { recursive: true });

const manifest = [];
for (const [slug, entry] of sources) {
  const markdown = slug === "glossary" ? glossary : readFileSync(path.join(root, entry.file), "utf8");
  const group = Object.entries(groups).find(([, slugs]) => slugs.includes(slug))?.[0] ?? "Start";
  const title = titleOf(markdown, slug);
  const outputPath = path.join(contentDir, `${slug}.md`);
  mkdirSync(path.dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, rewrite(markdown, entry.source));
  manifest.push({ slug, title, group, source: entry.source });
}

writeFileSync(path.join(contentDir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`rendered ${manifest.length} docs from ${sourceRef}`);
