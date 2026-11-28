# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. Earlier sessions aren't in your context, so also read this change's entries in `docs/STATUS.md` (the "Still to do" lines and deliberate deviations especially) and `git log` on the branch.
2. Compare each mistake with **Seen once** below. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. Then take it off the list. Add each new mistake to the list, with the change it happened on.
3. Remove anything out of date.
4. Improve this file, so that the next round makes a better change. Keep this as the last step.

## Seen once

Mistakes that have happened on one change so far. A second time means a rule or a check (step 2).

- Knowingly broke a written requirement, and recorded it in `docs/STATUS.md` instead of asking the person first: light toasts changed despite R-MODE-5 (dark-mode).
- `docs/STATUS.md` still said "Not committed yet" after the commit (dark-mode).
- `docs/spec.md` §3 listed only some of the change's new end-to-end tests (dark-mode).
- A component borrowed another component's CSS module (dark-mode).
- A test found icons by a library's internal class names (dark-mode).
- The review reported a finding without checking it in the code: it said App tests shared the saved mode, but `vi.resetModules()` already gave each test a fresh copy (dark-mode).
