// Calls the roll: writes src/components/swarm/roll.ts, the list of every
// agent whose cell passes, with what really happened to it on the day:
// when it signed in, when each of its checks failed, when it passed, which
// model it was and what it said when it reported back.
//
//   node scripts/swarm/roll.mjs
//
// The times come from scripts/swarm/log/NNN.jsonl (written by cell.mjs as
// the agents worked); the models and remarks from scripts/swarm/log/run.json
// (what the swarm's workflow returned); the quests from quests.json (what
// each agent's own sub-agent found when it was sent to read its parent's
// cell). keep.mjs puts both of those there. Every cell is checked again
// here, and one that does not pass is left out.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const CELLS = path.join(ROOT, "src/components/swarm/cells");
const LOG = path.join(HERE, "log");
const OUT = path.join(ROOT, "src/components/swarm/roll.ts");

/** Who was which model, if the run did not say: the same sum it used. */
const modelFor = (i) =>
  i % 10 === 0
    ? "fable"
    : i % 4 === 1
      ? "opus"
      : i % 4 === 3
        ? "haiku"
        : "sonnet";

let checked = "";
try {
  checked = execFileSync(
    process.execPath,
    [path.join(HERE, "cell.mjs"), "all"],
    {
      encoding: "utf8",
    },
  );
} catch (error) {
  // It exits 1 when any cell fails: what it printed is still the answer.
  checked = String(error.stdout ?? "");
}
const passing = new Set(
  [...checked.matchAll(/^PASS\s+c(\d{3})/gm)].map((m) => m[1]),
);
const failing = [...checked.matchAll(/^FAIL\s+c(\d{3})\s+(.*)$/gm)];
for (const [, id, why] of failing) console.warn(`left out: c${id}: ${why}`);

const run = fs.existsSync(path.join(LOG, "run.json"))
  ? JSON.parse(fs.readFileSync(path.join(LOG, "run.json"), "utf8"))
  : [];
const reported = new Map(run.map((r) => [String(r.i).padStart(3, "0"), r]));
const quests = fs.existsSync(path.join(LOG, "quests.json"))
  ? JSON.parse(fs.readFileSync(path.join(LOG, "quests.json"), "utf8"))
  : [];
const found = new Map(quests.map((q) => [String(q.i).padStart(3, "0"), q]));
const tidy = (text, most) => {
  const one = String(text ?? "")
    .replace(/\s+/g, " ")
    .trim();
  return one.length > most ? one.slice(0, most - 1).trimEnd() + "…" : one;
};

const hands = [];
for (const id of [...passing].sort()) {
  const file = path.join(LOG, `${id}.jsonl`);
  const entries = fs.existsSync(file)
    ? fs
        .readFileSync(file, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line))
    : [];
  const at = (entry) => Date.parse(entry.at);
  const checks = entries.filter((entry) => entry.what === "check");
  const passes = checks.filter((entry) => entry.ok);
  const written = fs.statSync(path.join(CELLS, `c${id}.ts`)).mtimeMs;
  const began = entries.length ? at(entries[0]) : written;
  // The first time it passed: anything after that was polish.
  const passed = passes.length ? at(passes[0]) : written;
  const told = reported.get(id);
  const quest = found.get(id);
  hands.push({
    id,
    quest: tidy(quest?.quest, 72),
    vision: tidy(quest?.vision, 210),
    trail: (quest?.trail ?? []).slice(0, 5).map((step) => tidy(step, 34)),
    model: told?.recooked ? "fable" : (told?.model ?? modelFor(Number(id))),
    began,
    passed: Math.max(passed, began + 1000),
    // The ones before it first passed are shown as it arrives; the ledger
    // counts every one, the later cookings' too.
    fails: checks.filter((entry) => !entry.ok && at(entry) < passed).map(at),
    failedAll: checks.filter((entry) => !entry.ok).length,
    remark: tidy(told?.remark, 110),
    repaired: Boolean(told?.repaired),
    recooked: Boolean(told?.recooked),
  });
}
if (!hands.length) {
  console.error("No cell passes yet: nothing to call.");
  process.exit(1);
}

const first = Math.min(...hands.map((hand) => hand.began));
const seconds = (ms) => Math.round((ms - first) / 100) / 10;
const span = Math.max(...hands.map((hand) => seconds(hand.passed)));
const failed = hands.reduce((sum, hand) => sum + hand.failedAll, 0);
const repaired = hands.filter((hand) => hand.repaired).length;
const recooked = hands.filter((hand) => hand.recooked).length;
const questing = hands.filter((hand) => hand.quest).length;
const minutes = Math.max(1, Math.round(span / 60));
const ledger = [
  `${hands.length} agents`,
  ...(questing ? [`${questing} sub-agents`] : []),
  `${minutes} min`,
  `${failed} failed check${failed === 1 ? "" : "s"}`,
  ...(repaired ? [`${repaired} repaired`] : []),
  ...(recooked ? [`${recooked} recooked`] : []),
].join(" · ");

const lines = [
  "// Written by scripts/swarm/roll.mjs: do not edit by hand.",
  "//",
  "// The roll of the swarm: every agent whose cell is in the show, and what",
  "// really happened to it while the page was being made. Times are seconds",
  "// after the first agent signed in.",
  "",
  'import type { Cell } from "./kit";',
  ...hands.map((hand) => `import c${hand.id} from "./cells/c${hand.id}";`),
  "",
  "export interface Hand {",
  "  id: string;",
  "  cell: Cell;",
  '  model: "fable" | "opus" | "sonnet" | "haiku";',
  "  /** When it signed in, and when its cell first passed. */",
  "  began: number;",
  "  passed: number;",
  "  /** When each check it failed, failed. */",
  "  fails: number[];",
  "  /** What it said when it reported back. */",
  "  remark: string;",
  "  /** Whether a second agent had to finish it. */",
  "  repaired: boolean;",
  "  /** Whether it was not good enough, and was cooked again from nothing. */",
  "  recooked: boolean;",
  "  /**",
  "   * What its own sub-agent brought back from reading its cell and its log:",
  "   * what it was after, how it went, and what it would say it did.",
  "   */",
  "  quest: string;",
  "  trail: string[];",
  "  vision: string;",
  "}",
  "",
  "/** How long the whole run took, and when it started. */",
  `export const RUN = { seconds: ${span}, started: ${JSON.stringify(new Date(first).toISOString())} };`,
  "",
  "/** The run in a line. */",
  `export const LEDGER = ${JSON.stringify(ledger)};`,
  "",
  "// prettier-ignore",
  "export const ROLL: Hand[] = [",
  ...hands.map(
    (hand) =>
      `  { id: "${hand.id}", cell: c${hand.id}, model: "${hand.model}", began: ${seconds(hand.began)}, passed: ${seconds(hand.passed)}, fails: [${hand.fails.map(seconds).join(", ")}], remark: ${JSON.stringify(hand.remark)}, repaired: ${hand.repaired}, recooked: ${hand.recooked}, quest: ${JSON.stringify(hand.quest)}, trail: ${JSON.stringify(hand.trail)}, vision: ${JSON.stringify(hand.vision)} },`,
  ),
  "];",
  "",
];
fs.writeFileSync(OUT, lines.join("\n"));
console.log(`${hands.length} on the roll (${ledger}).`);
