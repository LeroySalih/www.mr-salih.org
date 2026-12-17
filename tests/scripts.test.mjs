// The release flow's scripts: scripts/release-test.sh (the "Tests" check) and scripts/deploy.sh
// (the live deploy on dino.ksa, run by the dashboard agent after Leroy's Approve).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, mkdtempSync, mkdirSync, copyFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const scripts = new URL("../scripts/", import.meta.url);

// Under `set -o pipefail`, `cmd | head` fails the whole pipeline with exit 141 (SIGPIPE) as soon
// as cmd writes more than head reads (a maths-ranger deploy failed that way).
test("no pipefail script pipes into head", () => {
  for (const f of readdirSync(scripts).filter((f) => f.endsWith(".sh"))) {
    const text = readFileSync(new URL(f, scripts), "utf8");
    assert.ok(!(/pipefail/.test(text) && /\|\s*head\b/.test(text)), f);
  }
});

test("the Tests check runs the release test, and the old Release workflow is gone", () => {
  const wf = readFileSync(new URL("../.github/workflows/tests.yml", import.meta.url), "utf8");
  assert.match(wf, /run: bash scripts\/release-test\.sh/);
  assert.ok(!existsSync(new URL("../.github/workflows/release.yml", import.meta.url)));
});

const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();

// A made-up GitHub repo with main and prod, and a live folder cloned on prod (the old flow), with
// deploy.sh in it and a pretend docker. `failExec` makes the health check fail.
function liveFolder({ failExec = false } = {}) {
  const tmp = mkdtempSync(join(tmpdir(), "www-deploy-"));
  const [origin, work, live, bin] = ["origin.git", "work", "live", "bin"].map((n) => join(tmp, n));
  git(tmp, "init", "-q", "--bare", "-b", "main", origin);
  git(tmp, "clone", "-q", origin, work);
  git(work, "config", "user.name", "t");
  git(work, "config", "user.email", "t@example.invalid");
  mkdirSync(join(work, "scripts"));
  copyFileSync(new URL("deploy.sh", scripts), join(work, "scripts", "deploy.sh"));
  writeFileSync(join(work, ".gitignore"), ".deploy.lock\n");
  git(work, "add", ".");
  git(work, "commit", "-q", "-m", "first");
  git(work, "push", "-q", "origin", "main", "main:prod");
  git(tmp, "clone", "-q", "-b", "prod", origin, live);
  writeFileSync(join(work, "new.txt"), "merged after the switch\n");
  git(work, "add", ".");
  git(work, "commit", "-q", "-m", "merged into main");
  git(work, "push", "-q", "origin", "main");
  mkdirSync(bin);
  writeFileSync(join(bin, "docker"), failExec ? '#!/bin/sh\n[ "$2" = exec ] && exit 1\nexit 0\n' : "#!/bin/sh\nexit 0\n", { mode: 0o755 });
  writeFileSync(join(bin, "sleep"), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
  return { origin, live, env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } };
}

const deploy = (live, env, branch) =>
  spawnSync("bash", ["scripts/deploy.sh"], { cwd: live, env: { ...env, DEPLOY_BRANCH: branch }, encoding: "utf8" });

test("deploy switches the live folder from prod to main and pulls it", () => {
  const { origin, live, env } = liveFolder();
  const r = deploy(live, env, "main");
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(git(live, "rev-parse", "--abbrev-ref", "HEAD"), "main");
  assert.equal(git(live, "rev-parse", "HEAD"), git(origin, "rev-parse", "main"));
  assert.ok(existsSync(join(live, "new.txt")));
});

test("deploy refuses a branch that is not main", () => {
  const { live, env } = liveFolder();
  const r = deploy(live, env, "claude/x");
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /only main/);
  assert.equal(git(live, "rev-parse", "--abbrev-ref", "HEAD"), "prod");
});

test("a deploy whose site does not answer goes back to the files that were live and fails", () => {
  const { live, env } = liveFolder({ failExec: true });
  const before = git(live, "rev-parse", "HEAD");
  const r = deploy(live, env, "main");
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /does not answer either|is live again/);
  assert.equal(git(live, "rev-parse", "HEAD"), before);
  assert.ok(!existsSync(join(live, "new.txt")));
});
