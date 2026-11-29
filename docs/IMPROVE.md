# Improve the harness

Run this at Deploy, after the review fixes and before the merge. If the review hasn't run yet, say so to the person: its findings are part of step 1, so run this again after the review fixes, for those findings only.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. Earlier sessions aren't in your context, so also read this change's entries in `docs/STATUS.md` (the "Still to do" and "Watch for" lines, the deliberate deviations, the ui-check reports and anything found at the first real run) and `git log` on the branch. A value the person changed in a commit after Build is a correction too: `git log -p main..HEAD` shows it.
2. Compare each mistake with **Seen once** below. Don't stop at the mistakes someone reported: for each item on the list, check this change's diff for it too, since a repeat nobody noticed still counts. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. Then take it off the list. Add each new mistake to the list, with the change it happened on. A mistake made twice on the same change counts as twice.
3. Remove anything out of date.
4. Record in `docs/STATUS.md` what this round found and changed, and what was suggested to the person.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.

## Seen once

Mistakes that have happened on one change so far. A second time means a rule or a check (step 2).

- Knowingly broke a written requirement, and recorded it in `docs/STATUS.md` instead of asking the person first: light toasts changed despite R-MODE-5 (dark-mode).
- `docs/STATUS.md` still said "Not committed yet" after the commit (dark-mode).
- A component borrowed another component's CSS module (dark-mode).
- A test found icons by a library's internal class names (dark-mode).
- The review reported a finding without checking it in the code: it said App tests shared the saved mode, but `vi.resetModules()` already gave each test a fresh copy (dark-mode).
- Wrote down how a tool behaves without trying it: `ui-check.md` and `docs/STATUS.md` said the Playwright MCP server saves plainly named screenshots in `.playwright-mcp/`, but it saves them in the project root (multi-user).
- Filled in a value only the person knows with a guess instead of asking: `render.yaml`'s `ACCOUNTABLE_TZ` was `America/New_York`, and the person changed it to `Australia/Sydney` (multi-user).
- Put a breakpoint at exactly a screen width the app must fit: the tagline hid below 1440px, so at 1440px itself the top bar overflowed. No test checked the bar at the target widths until ui-check found it (multi-user).
- Wrote a migration that only SQLite had ever run: `activities.done` had the default `0`, which Postgres refuses on a boolean, and the sample ids didn't move Postgres's id sequences. Found at the first start against Supabase, since no test runs Postgres (multi-user).
