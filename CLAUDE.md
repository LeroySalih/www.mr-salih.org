# Working on www.mr-salih.org

Static site: edit `src/` and `public/`, then `npm run build` and commit the rebuilt `site/` with your change (nginx serves the committed `site/`). `npm test` runs the tests.

## How work moves in this repo (Leroy's rules)

1. **You work on your own branch** `claude/<topic>` (a cloud thread's own `claude/...` branch counts), started from an up-to-date `origin/main`.
2. **Every push to a `claude/*` branch shows on the preview site within about 15 seconds** (it shows the most recently pushed `claude/*` branch). Commit and push often, and after each push tell Leroy it is on the preview, with the branch name and short commit id.
3. **Leroy releases.** When he is happy with the preview he runs the **Release** workflow (Actions tab) with your branch: he approves first, then it merges the branch into main, runs `.github/release-test.sh`, and if that passes moves `prod`, which goes live. You never push `main` or `prod`, merge into them, or rebase or force-push anything shared.

- Work is not finished until it is committed and pushed. Never end a turn with uncommitted changes; if you can't finish, push what you have and say so.
- If your branch falls behind main, merge `origin/main` into it (no rebase) and push, so the preview and the release test what will really ship.
- Keep `.github/release-test.sh` passing: run it (or at least `npm test`) before you tell Leroy something is ready.
- Never commit secrets: `.env` files, keys, tokens, passwords.

## The DINO deploy dashboard (how pushes become previews and releases)

Source of truth: the agent docs at https://dashboard.mr-salih.org/public/ (no sign-in):
`branches.md`, `release-flow.md`, `prompt.md`, `new-app.md`, `app-CLAUDE.md`, `release.yml`.
Where they differ from this file, this file wins for this repo.

The dashboard ("DINO deploys", https://dashboard.mr-salih.org/) watches the
GitHub repos. You never call it: you interact with it only through git pushes,
and Leroy interacts with it through the Release workflow. The docs name no
webhook URL, events or secret, and there is nothing for an agent to configure.

### What happens to a push

1. **Push** a `claude/<topic>` branch.
2. **Preview:** the dashboard sees the push and puts that commit on
   https://www-preview.mr-salih.org (this repo is fast; the docs say "within a
   minute or two" in general). One preview per app: the last push to any
   `claude/*` branch wins. Only Leroy can sign in to previews, so always tell
   him the branch and short sha; don't claim you checked the preview yourself.
3. **Release:** Leroy runs **Release** (`.github/workflows/release.yml`) from
   `main` with inputs:
   - `branch` (required): the `claude/...` branch he previewed.
   - `sha` (optional, 7+ chars): the commit he previewed. The run refuses if the
     branch tip has moved past it, so **never push again after saying "ready"
     without giving him the new sha.**
   The run checks that LeroySalih started it, waits for approval on the
   `production` environment, rejects `main`/`prod` as the branch, merges with
   `git merge --no-ff -m "Release <branch> (<sha7>)"`, runs
   `bash .github/release-test.sh`, then pushes `main`, merges `main` into `prod`
   by PR, and sets commit status **`dino/release`** (`success`, "Approved and
   tested; dino.ksa deploys it", linked to the run) on the `prod` commit. It uses
   only `github.token`; GitHub holds no server keys.
4. **Live:** the deploy agent on the `dino.ksa` server deploys `prod` to
   https://www.mr-salih.org only after the dashboard has checked the
   `dino/release` status against that Release run (right workflow, from `main`,
   approved by Leroy). If the release test fails nothing changes: fix the branch,
   push, and give Leroy the new sha.

`main` and `prod` reject direct pushes. Only the Release workflow touches them.

### Rules from the agent docs (on top of the ones above)

- Branch names: `claude/` plus 2 to 5 lowercase hyphenated words; one piece of
  work per branch.
- Commit messages: a one-line, user-facing summary of about 70 characters with
  no full stop, a blank line, then why and which tests ran. Add or update tests
  with the change. Never commit secrets or real pupil data.
- After each push report: branch, short sha, preview link, what changed, tests run.
- Before "ready": run `.github/release-test.sh` and say what you ran.
- App repos on the release flow **don't use pull requests into `main`**; the
  Release workflow is the gate. Never open PRs into `main` or `prod`, never run
  Release yourself, never deploy by hand.
- If GitHub refuses a push, **stop and report it** to Leroy; don't work around it.
- Don't change `.github/workflows/release.yml`, rulesets or repo settings unless
  Leroy asks. Only the Test step (and setup it needs) may differ from the template.

### Other apps on the same flow

| App | Repo | Preview | Live | Release test |
|---|---|---|---|---|
| Website (this repo) | `LeroySalih/www.mr-salih.org` | www-preview.mr-salih.org | www.mr-salih.org | `.github/release-test.sh` |
| Materials Shop | `LeroySalih/materials-shop` | materials-preview.mr-salih.org | materials.mr-salih.org | `scripts/release-test.sh` |
| Database Practice | `LeroySalih/db-sim` | db-sim-preview.mr-salih.org | db-sim.mr-salih.org | `scripts/release-test.sh` |
| PDF Splitter | `LeroySalih/pdf-splitter` | pdf-splitter-preview.mr-salih.org | pdf-splitter.mr-salih.org | `scripts/release-test.sh` |
| Spreadsheet Practice | `LeroySalih/spreasheet-sim` (sic) | spreadsheet-sim-preview.mr-salih.org | spreadsheet-sim.mr-salih.org | `scripts/release-test.sh` |

### Adding a new app to the dashboard (`new-app.md`)

Not needed for this repo, but if asked: on a `claude/<topic>` branch add a
"release kit", open a PR into `main` (the one case a PR is used, because Release
isn't on `main` yet), then Leroy adds the repo on the dashboard's **Add repo**
page, which sets up GitHub, preview, live and hostnames. The kit:

- `deploy/dino-app.json` manifest: `name`, `repo`, `description`, `approvers`
  (`["LeroySalih"]`), and `prod` / `preview` objects each with `server`
  (`dino` / `coding`), `dir`, `command`, `timeoutMinutes`, `hostname`,
  `service` (internal URL, e.g. `http://my-app-web:8080`), `env`, `secrets`
  (names only), `withoutSecrets`; optional `preview.reset`; `keycloak`
  (`client`, `redirectUris`, `postLogoutRedirectUris`, `webOrigins`) only for
  apps that sign in through UMS. Secret values never go in the repo; Leroy types
  them on the Add repo page.
- `.github/workflows/release.yml` copied from the template; change only Test.
- A release test script: Docker build, own compose project, fake data, no
  secrets, tests + smoke test, teardown, fail on any error.
- A preview script: separate names/tags, no host port, safe to rerun every push.
- A deploy script: fast-forward pull, build, health checks, roll back to the
  previous images on failure.
- `CLAUDE.md` from `app-CLAUDE.md`, with preview hostname and test commands.

Working example: `LeroySalih/pdf-splitter`.
