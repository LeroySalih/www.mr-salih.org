# Working on www.mr-salih.org

Static site: edit `src/` and `public/`, then `npm run build` and commit the rebuilt `site/` with your change (nginx serves the committed `site/`). `npm test` runs the tests.

## How work moves in this repo (Leroy's rules)

1. **You work on your own branch** `claude/<topic>` (a cloud thread's own `claude/...` branch counts), started from an up-to-date `origin/main`.
2. **Every push to a `claude/*` branch shows on the preview site within about 15 seconds** (it shows the most recently pushed `claude/*` branch). Commit and push often, and after each push tell Leroy it is on the preview, with the branch name and short commit id.
3. **Leroy releases.** When he is happy with the preview he runs the **Release** workflow (Actions tab) with your branch: he approves first, then it merges the branch into main, runs `.github/release-test.sh`, and if that passes moves `prod`, which goes live. You never push `main` or `prod`, merge into them, or rebase or force-push anything shared.

- Work is not finished until it is committed and pushed. Never end a turn with uncommitted changes; if you can't finish, push what you have and say so.
- If your branch falls behind main, merge `origin/main` into it (no rebase) and push, so the preview and the release test what will really ship.
- Keep `.github/release-test.sh` passing: run it (or at least `npm test`) before you tell Leroy something is ready.
- **No spec points on the site.** Don't put exam specification point references (such as "Spec 1.8" or "5.6.2a") in page text, link labels, titles or file names. Naming the qualification (e.g. Edexcel 1DT0) is fine. `npm test` checks the built pages for this.
- Never commit secrets: `.env` files, keys, tokens, passwords.
