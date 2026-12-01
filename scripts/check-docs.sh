#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
README="$ROOT/README.md"

python3 - "$README" "$ROOT" <<'PY'
import subprocess
import sys
from pathlib import Path

readme_path = Path(sys.argv[1])
root = Path(sys.argv[2])
text = readme_path.read_text(encoding="utf-8")
begin = "<!-- BEGIN GENERATED DEPLOYMENTS -->"
end = "<!-- END GENERATED DEPLOYMENTS -->"
if begin not in text or end not in text:
    raise SystemExit("generated deployments markers not found in README.md")
if text.count(begin) != 1 or text.count(end) != 1:
    raise SystemExit("generated deployments markers must appear once")
section = text.split(begin, 1)[1].split(end, 1)[0].strip("\n")
expected = subprocess.check_output(
    ["python3", str(root / "scripts" / "render-deployments.py")], text=True
).strip("\n")
if section != expected:
    raise SystemExit("README deployments table does not match scripts/render-deployments.py")
print("README deployments table matches contracts/deployments.json.")
PY

if ! grep -q '^## Numbers$' "$README"; then
    echo "Numbers section not found; skipping."
    exit 0
fi

python3 - "$README" "$ROOT" <<'PY'
import json
import re
import sys
from pathlib import Path

readme = Path(sys.argv[1])
root = Path(sys.argv[2])

fields = {
    "oracle_gas.json": [
        ["oracle_gas.json:earlyGas"],
        ["oracle_gas.json:lateGas"],
        ["oracle_gas.json:capacity"],
        ["oracle_gas.json:twapWindow"],
        ["oracle_gas.json:maxObservationAge"],
    ],
    "twap_accuracy.json": [
        ["twap_accuracy.json:startTick"],
        ["twap_accuracy.json:pushedTick"],
        ["oracle_gas.json:twapWindow"],
        ["twap_accuracy.json:twapTick"],
        ["twap_accuracy.json:observations"],
        ["twap_accuracy.json:tickError"],
        ["twap_accuracy.json:sqrtDeviationBps"],
    ],
    "rebalance_bounds.json": [
        ["rebalance_bounds.json:width"],
        ["rebalance_bounds.json:centerShift"],
        ["rebalance_bounds.json:elapsed"],
        ["rebalance_bounds.json:navChangeBps"],
    ],
    "deposit_guard.json": [
        ["deposit_guard.json:deviationBps"],
        ["deposit_guard.json:capBps"],
        ["deposit_guard.json:protocolCapBps"],
    ],
    "flow_invariance.json": [
        ["flow_invariance.json:bigAlphaDelta"],
        ["flow_invariance.json:relativeDifferenceBps"],
        ["flow_invariance.json:depositAlphaDelta", "flow_invariance.json:withdrawAlphaDelta"],
    ],
    "rebalance_alpha_cost.json": [
        ["rebalance_alpha_cost.json:navLossBps"],
        ["rebalance_alpha_cost.json:alphaCostBps"],
    ],
    "churner_alpha.json": [
        ["churner_alpha.json:rebalanceCount"],
        ["churner_alpha.json:rankingGapBps"],
        ["churner_alpha.json:summedCostBps"],
    ],
    "worst_case_loss.json": [
        ["worst_case_loss.json:conservative.HorizonSeconds"],
        ["worst_case_loss.json:conservative.NavLossFloorBps"],
        ["worst_case_loss.json:conservative.IntervalSeconds"],
        ["worst_case_loss.json:conservative.DailyBudgetBps"],
        ["worst_case_loss.json:conservative.BoundBps"],
        ["worst_case_loss.json:conservative.ObservedBps"],
        ["worst_case_loss.json:conservative.Rebalances"],
        ["worst_case_loss.json:balanced.NavLossFloorBps"],
        ["worst_case_loss.json:balanced.IntervalSeconds"],
        ["worst_case_loss.json:balanced.DailyBudgetBps"],
        ["worst_case_loss.json:balanced.BoundBps"],
        ["worst_case_loss.json:balanced.ObservedBps"],
        ["worst_case_loss.json:balanced.Rebalances"],
        ["worst_case_loss.json:aggressive.NavLossFloorBps"],
        ["worst_case_loss.json:aggressive.IntervalSeconds"],
        ["worst_case_loss.json:aggressive.DailyBudgetBps"],
        ["worst_case_loss.json:aggressive.BoundBps"],
        ["worst_case_loss.json:aggressive.ObservedBps"],
        ["worst_case_loss.json:aggressive.Rebalances"],
    ],
    "placebo_curators.json": [
        ["placebo_curators.json:k"],
        ["placebo_curators.json:placeboSamples"],
        ["placebo_curators.json:regimes"],
        ["placebo_curators.json:envelopes"],
        ["placebo_curators.json:reactiveMeanBpsHundredths"],
        ["placebo_curators.json:staticMeanBpsHundredths"],
        ["placebo_curators.json:placeboMeanBpsHundredths"],
        ["placebo_curators.json:placeboStdBpsHundredths"],
        ["placebo_curators.json:placeboMinBpsHundredths"],
        ["placebo_curators.json:placeboP25BpsHundredths"],
        ["placebo_curators.json:placeboP50BpsHundredths"],
        ["placebo_curators.json:placeboP75BpsHundredths"],
        ["placebo_curators.json:placeboMaxBpsHundredths"],
        ["placebo_curators.json:zScoreScale"],
        ["placebo_curators.json:reactiveVsPlaceboZScoreTimes100"],
        ["placebo_curators.json:worstRebalanceLossBpsHundredths"],
        ["placebo_curators.json:lossBoundBpsHundredths"],
        ["placebo_curators.json:maxDrawdownVsHoldBpsHundredths"],
    ],
}

lines = readme.read_text(encoding="utf-8").splitlines()
start = next(index for index, line in enumerate(lines) if line.strip() == "## Numbers")
end = next((index for index in range(start + 1, len(lines)) if lines[index].startswith("## ")), len(lines))

bullets = []
current = []
for line in lines[start + 1 : end]:
    if line.startswith("- "):
        if current:
            bullets.append(" ".join(current))
        current = [line[2:]]
    elif current and line.strip():
        current.append(line.strip())
    elif current:
        bullets.append(" ".join(current))
        current = []
if current:
    bullets.append(" ".join(current))

cache = {}


def expected(spec):
    filename, field = spec.split(":", 1)
    if filename not in cache:
        path = root / "evidence" / filename
        if not path.exists():
            raise SystemExit(f"missing evidence file: evidence/{filename}")
        cache[filename] = json.loads(path.read_text(encoding="utf-8"))
    value = cache[filename]
    for part in field.split("."):
        if part not in value:
            raise SystemExit(f"missing field: evidence/{filename}:{field}")
        value = value[part]
    return value


failures = []
checked = 0
for bullet in bullets:
    link = re.search(r"\]\((evidence/[A-Za-z0-9_./-]+\.json)\)", bullet)
    if not link:
        failures.append(f"no evidence link in bullet: {bullet[:80]}")
        continue
    artifact = Path(link.group(1)).name
    if artifact not in fields:
        failures.append(f"no field map for evidence/{artifact}")
        continue
    text = re.sub(r"<!--.*?-->", "", bullet)
    text = re.sub(r"\[[^\]]*\]\([^)]*\)", "", text)
    text = text.replace("`", "").replace("**", "")
    numbers = [int(token.replace(",", "")) for token in re.findall(r"(?<![\w])-?\d[\d,]*(?![\w])", text)]
    specs = fields[artifact]
    if len(numbers) != len(specs):
        failures.append(
            f"evidence/{artifact}: found {len(numbers)} figures but expected {len(specs)}: {numbers}"
        )
        continue
    for number, group in zip(numbers, specs):
        for spec in group:
            checked += 1
            actual = expected(spec)
            if actual != number:
                failures.append(f"evidence/{spec}: README has {number}, artifact has {actual}")

if failures:
    print("README number check failed:")
    for failure in failures:
        print(f"- {failure}")
    raise SystemExit(1)

print(f"README number check: {checked} field comparisons across {len(bullets)} bullets.")
PY
