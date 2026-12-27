// Runs a docs page's examples against a fresh TachyonCMS and checks each answer.
//
//   node docs/scripts/run-page.mjs [page.md|page.mdx ...]
//
// With no pages, it runs every page that has something to run. For each page it starts
// docs/tests/compose.yml from empty (the release image and Postgres 17), then runs,
// in page order and in one shell's worth of state:
//
// - each ```sh run block;
// - each <Snippet name="..." />, in every client it comes in (curl, Node, Python).
//
// If a ```json block follows one of them, with nothing but blank lines between, that's
// the answer it must give:
// the output has to parse as JSON and hold everything the block shows. IDs, timestamps
// and tokens differ on every run, so both sides have them swapped for placeholders
// first, and a block may leave keys out (pages trim long answers).
//
// A step with no answer to check must still succeed. In the shell, curl runs with
// --fail-with-body there, so an error status fails the step rather than passing on exit 0;
// Node's fetch and Python's requests are wrapped to fail on one the same way. Shell steps
// run with errexit, which `export X=$(...)` would defeat by hiding the substitution's
// status, so a page writes `X=$(...)` and `export X` on its own line, and the runner
// refuses the first form.
// Node and Python steps see the variables earlier shell steps exported, such as $TOKEN.
//
// A server that wants a setup token (GET /api/setup says tokenRequired) gets one from
// `tachyon setup-token` in its container, exported to every step as $SETUP_TOKEN.
//
// TACHYON_PORT moves the CMS off port 3000; every localhost:3000 in what runs moves with it,
// and moves back in answers before they're compared.

import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CLIENTS } from "../src/lib/snippets.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const docsDir = join(root, "docs/src/content/docs");
const compose = join(root, "docs/tests/compose.yml");

/** The runnable steps of a page, each with the JSON it must answer, if the page shows one. */
export function steps(source) {
  const items = [];
  const lines = source.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const fence = lines[i].match(/^(`{3,}|~{3,})\s*(\S*)\s*(.*)$/);
    if (fence) {
      const end = lines.findIndex((l, j) => j > i && l.startsWith(fence[1]) && l.trim() === fence[1]);
      if (end < 0) throw new Error(`unclosed code block at line ${i + 1}`);
      items.push({ kind: "code", lang: fence[2], meta: fence[3].split(/\s+/), body: lines.slice(i + 1, end).join("\n"), line: i + 1, last: end });
      i = end;
      continue;
    }
    const snippet = lines[i].match(/^\s*<Snippet\s+name="([^"]+)"\s*\/>\s*$/);
    if (snippet) items.push({ kind: "snippet", name: snippet[1], line: i + 1, last: i });
  }
  const out = [];
  items.forEach((item, n) => {
    const runnable = item.kind === "snippet" || (item.lang === "sh" && item.meta.includes("run"));
    if (!runnable) return;
    const next = items[n + 1];
    // Prose between the two means the json block is about something else.
    const adjacent = next && lines.slice(item.last + 1, next.line - 1).every((l) => l.trim() === "");
    const expect = adjacent && next.kind === "code" && next.lang === "json" ? next.body : undefined;
    const { last, ...step } = item;
    out.push({ ...step, expect });
  });
  return out;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
const TOKEN = /^(tc[sy])_\S*$/;

/** A JSON value with what changes from run to run swapped for placeholders. */
export function normalise(value) {
  if (Array.isArray(value)) return value.map(normalise);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, normalise(v)]));
  if (typeof value !== "string") return value;
  if (UUID.test(value)) return "<uuid>";
  if (TIME.test(value)) return "<time>";
  // Session tokens and API keys stay apart, so a page can't show one where the other comes back.
  const token = TOKEN.exec(value);
  if (token) return `<${token[1]}_token>`;
  return value;
}

/** Where actual leaves out or differs from something expected shows, as a list of paths. */
export function missing(expected, actual, path = "$") {
  if (Array.isArray(expected)) {
    if (!Array.isArray(actual) || actual.length !== expected.length) return [`${path}: expected ${expected.length} items`];
    return expected.flatMap((e, i) => missing(e, actual[i], `${path}[${i}]`));
  }
  if (expected && typeof expected === "object") {
    if (!actual || typeof actual !== "object" || Array.isArray(actual)) return [`${path}: expected an object`];
    return Object.entries(expected).flatMap(([k, v]) => (k in actual ? missing(v, actual[k], `${path}.${k}`) : [`${path}.${k}: missing`]));
  }
  return expected === actual ? [] : [`${path}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`];
}

/** Every page with at least one runnable step. */
export function runnablePages() {
  return readdirSync(docsDir, { recursive: true })
    .filter((f) => /\.mdx?$/.test(f))
    .map((f) => join(docsDir, f))
    .filter((f) => steps(readFileSync(f, "utf8")).length)
    .sort();
}

const port = process.env.TACHYON_PORT ?? "3000";
const local = (code) => code.replaceAll("localhost:3000", `localhost:${port}`);

function sh(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], ...opts });
}

/** The setup token for a fresh stack, from the host command the pages teach; empty if the server wants none. */
function setupToken() {
  const link = sh("docker", ["compose", "-f", compose, "exec", "-T", "cms", "tachyon", "setup-token"], { env: { ...process.env, TACHYON_PORT: port } });
  return link.trim().replace(/^.*token=/, "");
}

async function freshStack() {
  const env = { ...process.env, TACHYON_PORT: port };
  sh("docker", ["compose", "-f", compose, "down", "-v", "--remove-orphans"], { env, stdio: "ignore" });
  sh("docker", ["compose", "-f", compose, "up", "-d", "--wait"], { env, stdio: "inherit" });
  for (let i = 0; i < 120; i++) {
    const answer = await fetch(`http://localhost:${port}/api/setup`).then((r) => (r.ok ? r.json() : null), () => null);
    // A server that wants a token gets one, as a reader would: `tachyon setup-token` on the host.
    if (answer) return answer.tokenRequired ? setupToken() : "";
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`TachyonCMS didn't answer on localhost:${port}`);
}

// Node and Python steps with no answer to check run through these, which fail on a 4xx or 5xx.
const STRICT_NODE = `const fetch_ = globalThis.fetch;
globalThis.fetch = async (...args) => {
  const res = await fetch_(...args);
  if (res.status >= 400) throw new Error(\`\${res.status} from \${res.url}\`);
  return res;
};
`;
const STRICT_PYTHON = `import runpy, sys
try:
    import requests
    request_ = requests.Session.request
    def request(self, *args, **kwargs):
        res = request_(self, *args, **kwargs)
        res.raise_for_status()
        return res
    requests.Session.request = request
except ImportError:
    pass
runpy.run_path(sys.argv[1], run_name="__main__")
`;

// `export X=$(...)` always succeeds, whatever the command inside did; so do `local` and
// `declare -x`, quoted or with backticks.
const HIDDEN_STATUS = /^\s*(?:export|declare\s+-x|local)\s+[A-Za-z_]\w*=["']?(?:\$\(|`)/m;

/** Runs one page's steps. Returns the failures, as messages. */
export function runPage(file, dir, snippetsDir = join(root, "docs/snippets"), setupToken = "") {
  const failures = [];
  const state = join(dir, "state.sh");
  // Pages that create the first Admin send $SETUP_TOKEN, as Install teaches.
  writeFileSync(state, setupToken ? `export SETUP_TOKEN='${setupToken}'\n` : "");
  writeFileSync(join(dir, "strict.mjs"), STRICT_NODE);
  writeFileSync(join(dir, "strict.py"), STRICT_PYTHON);
  const name = relative(root, file);
  for (const step of steps(readFileSync(file, "utf8"))) {
    const runs =
      step.kind === "snippet"
        ? CLIENTS.flatMap((c) => {
            try {
              return [{ client: c, code: readFileSync(join(snippetsDir, `${step.name}.${c.ext}`), "utf8") }];
            } catch {
              return [];
            }
          })
        : [{ client: CLIENTS[0], code: step.body }];
    if (!runs.length) failures.push(`${name}:${step.line}: no files for snippet ${step.name}`);
    for (const { client, code } of runs) {
      const where = `${name}:${step.line}${step.kind === "snippet" ? ` (${client.label})` : ""}`;
      if (client.ext === "sh" && HIDDEN_STATUS.test(code)) {
        failures.push(`${where}: \`export X=$(...)\` hides a failure; write X=$(...), then export X`);
        continue;
      }
      let script = join(dir, `step.${client.ext}`);
      // With no answer to compare, an error status has to fail the step.
      const checked = step.expect === undefined;
      const strict = checked ? `set -o pipefail\ncurl() { command curl --fail-with-body "$@"; }\n` : "";
      // Shell steps share their variables with the steps after them. inherit_errexit is
      // bash 4.4 and later; macOS still ships 3.2.
      if (client.ext === "sh") writeFileSync(script, `shopt -s inherit_errexit 2>/dev/null || true\nset -a\n. ${state}\nset +a\n${strict}${local(code)}\nexport -p > ${state}\n`);
      else writeFileSync(script, local(code));
      const wrap = !checked ? [] : client.ext === "mjs" ? ["--import", pathToFileURL(join(dir, "strict.mjs")).href] : client.ext === "py" ? [join(dir, "strict.py")] : [];
      // Node and Python run under a shell that has loaded those variables too.
      const run = [...client.run, ...wrap, script].map((a) => `'${a.replaceAll("'", "'\\''")}'`).join(" ");
      const res = spawnSync("bash", ["-c", `set -a; . '${state}'; set +a; exec ${run}`], { encoding: "utf8", cwd: dir, env: process.env });
      if (res.status !== 0) {
        failures.push(`${where}: exited ${res.status}\n${res.stderr}`);
        continue;
      }
      if (step.expect === undefined) {
        console.log(`  ok   ${where}`);
        continue;
      }
      let actual;
      try {
        // URLs in answers, such as a file's, name the port the stack ran on: back to the page's.
        actual = JSON.parse(res.stdout.replaceAll(`localhost:${port}`, "localhost:3000"));
      } catch {
        failures.push(`${where}: output isn't JSON:\n${res.stdout}`);
        continue;
      }
      const diff = missing(normalise(JSON.parse(step.expect)), normalise(actual));
      if (diff.length) failures.push(`${where}: answer doesn't match the page\n  ${diff.join("\n  ")}\n${res.stdout}`);
      else console.log(`  ok   ${where} matches its answer`);
    }
  }
  return failures;
}

/**
 * A fresh folder for one page's steps to run in, holding a copy of what
 * docs/tests/fixtures/<page>/ has, such as an image a page uploads. `fixtures` is for tests.
 */
export function pageDir(page, fixtures = join(root, "docs/tests/fixtures")) {
  const dir = mkdtempSync(join(tmpdir(), "run-page-"));
  const own = join(fixtures, relative(docsDir, page).replace(/\.mdx?$/, ""));
  if (existsSync(own)) cpSync(own, dir, { recursive: true });
  return dir;
}

async function main(args) {
  const pages = args.length ? args.map((a) => join(process.cwd(), a)) : runnablePages();
  // So a page's own `docker compose run cms ...` reaches this stack, as it would the reader's.
  process.env.COMPOSE_FILE = compose;
  // A project of this run's own, so `down -v` never removes someone else's examples stack.
  process.env.COMPOSE_PROJECT_NAME ||= `tachyon-docs-examples-${process.pid}`;
  let failed = 0;
  try {
    for (const page of pages) {
      console.log(relative(root, page));
      const token = await freshStack();
      const dir = pageDir(page);
      try {
        for (const f of runPage(page, dir, undefined, token)) {
          failed++;
          console.error(`  FAIL ${f}`);
        }
      } finally {
        // state.sh in it holds every variable the steps exported, tokens and keys included.
        rmSync(dir, { recursive: true, force: true });
      }
    }
  } finally {
    sh("docker", ["compose", "-f", compose, "down", "-v", "--remove-orphans"], { stdio: "ignore" });
  }
  console.log(failed ? `\n${failed} step(s) failed.` : `\nEvery step on ${pages.length} page(s) ran and matched.`);
  return failed ? 1 : 0;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exitCode = await main(process.argv.slice(2));
