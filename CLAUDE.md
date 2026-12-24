# Working on www.mr-salih.org

Static site: edit `src/` and `public/`, then `npm run build` and commit the rebuilt `site/` with your change (nginx serves the committed `site/`). `npm test` runs the tests.

- `npm test`: the tests. `scripts/release-test.sh`: everything a change must pass (the "Tests" check
  runs it): the tests, `site/` matches the sources, links, alt text, then the real nginx container.
- `scripts/deploy.sh`: the live deploy on both servers (pull main, restart nginx, check; a failed check
  goes back to the files that were live before).
- Live runs on two servers: dino.ksa (www.mr-salih.org) and prod-uk (www.mr-salih.uk). Both follow
  `main`, and each deploy waits for Leroy's Approve. Settings: `deploy/dino-app.json`.

## How work moves in this repo (Leroy's rules, 17-12-2026)

The same four steps as every one of Leroy's repos:

1. **Work on a branch.** Commit to your `claude/<topic>` branch (or the one your thread was given),
   started from a fresh `origin/main`, and push. **Every push to a `claude/*` branch shows on the
   preview, www-preview.mr-salih.org, within about 15 seconds** (the most recently pushed `claude/*`
   branch). Tell Leroy: "On the preview: `<branch>` at `<short sha>`".
2. **Open a pull request into `main`.** The "Tests" check (`.github/workflows/tests.yml`) runs
   `scripts/release-test.sh` on it. Fix it until it is green.
3. **Merge only on Leroy's word.** When Leroy says "merge the PR" (or the same in other words) in your
   thread, merge it with a merge commit:
   `gh api -X PUT repos/LeroySalih/www.mr-salih.org/pulls/<n>/merge -f merge_method=merge`.
   Never merge a red PR, never merge without his words, and never push `main` directly. If GitHub
   refuses the merge, stop and ask Leroy to press Merge on the PR; don't get round it.
4. **Leroy approves on the dashboard.** Live (dino.ksa and prod-uk) follows `main`; the dashboard holds each deploy
   as **Needs approval** until Leroy approves with his passkey, and allows that only once the "Tests" run
   on that commit in `main` passed. After the merge, tell Leroy: "Merged PR <n> into main at
   `<short sha>`; it is waiting for your Approve on the dashboard." If the tests on `main` fail, fix it
   on a new branch and PR.

- Add or update tests with every change: a fix gets a test that failed before it.
- Work is not finished until it is committed and pushed. Never end a turn with uncommitted changes; if you can't finish, push what you have and say so.
- If your branch falls behind main, merge `origin/main` into it (no rebase) and push, so the preview and the PR test what will really ship.
- Keep `scripts/release-test.sh` passing: run it (or at least `npm test`) before you tell Leroy something is ready, and say which you ran.
- **No spec points on the site.** Don't put exam specification point references (such as "Spec 1.8" or "5.6.2a") in page text, link labels, titles or file names. Naming the qualification (e.g. Edexcel 1DT0) is fine. `npm test` checks the built pages for this.
- Never commit secrets: `.env` files, keys, tokens, passwords.

## Branch rules

1. **One working branch at a time.** Before you start, check for an open PR or a `claude/*` branch not
   yet merged into `main`. If there is one, carry on on it if it is your thread's or the work belongs
   together; otherwise ask Leroy (or the coordinator) whether to wait, build on it, or have it closed first.
2. **Always branch from a fresh `main`** (`git fetch origin main`, start from `origin/main`).
3. **Merged branches are deleted automatically**; don't recreate one, start the next work from `main`.
4. **Old branches show on the dashboard** (older than about a week with no merge): finish them, or tell
   Leroy so he can close them.
- Branch names `claude/<topic>`: 2 to 5 lowercase hyphenated words. Commit messages: one plain summary
  line saying what changes for users (about 70 characters, no full stop), a blank line, then why and
  which tests you ran.
- If a push is refused (rulesets, hooks), stop and tell Leroy what was refused. Never get round it.

The guides for agents are at https://dashboard.mr-salih.org/public/ (no sign-in needed); this file
wins where they differ.
