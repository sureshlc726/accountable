This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in a local SQLite database file, using SQLAlchemy Core with no raw SQL, and fills it with the sample data when the database is new.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

For now it runs locally. Later, Supabase will provide sign-in and the database, and the app will be deployed to Render.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together
- `npm test` runs all the tests and fails if any test fails
- `npm run seed` resets the database to the sample data
- `npm run check` runs every quality check and every test, and fails if any of them fails; `npm run check:quick` skips the end-to-end tests
- `npm run format` fixes the formatting
- A lefthook pre-commit hook formats the staged files, then runs lint, type checks and gitleaks (no tests)

Quality checks:

1. Prettier and ESLint (typescript-eslint, React Hooks and jsx-a11y recommended rules) for the frontend, the end-to-end tests and the Node scripts
2. ruff format and ruff check for the backend
3. Cyclomatic complexity of at most 15 per function: ESLint's `complexity` rule and ruff's C901
4. tsc for the frontend, ty for the backend
5. gitleaks across the repo's files and git history; the git-ignored `.env` is allowed
6. Unit test coverage of at least 80% (lines, statements, functions and branches in Vitest; lines and branches in pytest)

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with Playwright's own Chromium, which the tests install if it's missing. They start the app themselves, so `npm test` needs nothing else running. `npm run test:e2e:chrome` runs the same tests in the installed Google Chrome.

The tests use a database of their own, so running them never changes your data.
