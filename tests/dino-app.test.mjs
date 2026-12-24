import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

// deploy/dino-app.json is read by the UK server's deploy dashboard from main.
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const load = () => JSON.parse(readFileSync(join(root, "deploy/dino-app.json"), "utf8"));

test("deploy/dino-app.json is valid JSON for this repo", () => {
  assert.equal(load().repo, "LeroySalih/www.mr-salih.org");
});

test("the UK installation has the right server, branch, folder and hostname", () => {
  const { server, branch, dir, hostname } = load().installations.uk;
  assert.deepEqual(
    { server, branch, dir, hostname },
    { server: "prod-uk", branch: "main", dir: "/opt/www-mr-salih", hostname: "www.mr-salih.uk" }
  );
});

test("both live sites (KSA and UK) follow main and deploy with scripts/deploy.sh", () => {
  const { prod, installations } = load();
  for (const { branch, command } of [prod, installations.uk]) {
    assert.deepEqual({ branch, command }, { branch: "main", command: "bash scripts/deploy.sh" });
  }
});

test("the UK service matches the container name and port in docker-compose.yml", () => {
  const compose = readFileSync(join(root, "docker-compose.yml"), "utf8");
  const name = compose.match(/^\s*container_name:\s*(\S+)/m)?.[1];
  const port = compose.match(/^\s*-\s*"127\.0\.0\.1:\d+:(\d+)"/m)?.[1];
  assert.equal(name, "mr-salih-web");
  assert.equal(port, "80");
  assert.equal(load().installations.uk.service, `http://${name}:${port}`);
});
