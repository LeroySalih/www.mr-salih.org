// Under `set -o pipefail`, `cmd | head` fails the whole pipeline with exit 141 (SIGPIPE) as soon
// as cmd writes more than head reads (a maths-ranger deploy failed that way).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("the release test never pipes into head under pipefail", () => {
  const text = readFileSync(new URL("../.github/release-test.sh", import.meta.url), "utf8");
  assert.ok(!(/pipefail/.test(text) && /\|\s*head\b/.test(text)));
});
