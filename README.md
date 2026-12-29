# KeepMind AI

KeepMind helps a new teammate find the right file when the person who wrote it is away. Open **Home → Try the live example** to see a search before and after adding a short note. No account is required. **Quick guide** explains the vocabulary.

Built by Nandha Kumar P. This release keeps the existing Cloudflare database and AI bindings. To upgrade an existing deployment, replace the Worker with the contents of worker.js.

## 4.1 · Digital Twin dashboard

Open **Digital Twin** in the sidebar. Select **Try practice repo** to explore local evidence. Choose Ananya and payments.py to see one undocumented sole-contributor file with two direct importers. Use Team coverage to load real Git history. Select a contributor, focus file and learning goal. Chat and checklist progress are temporary and reset when changing focus.

The diagram shows direct imports only. Exposure counts depend on history coverage. Signed-in repository users can ask Workers AI for a handover or draft module documentation from indexed metadata and saved notes. Check drafts before sharing. Download .txt exports the focused module and its latest draft. Keep existing DB and AI bindings when replacing worker.js.

## Developer Digital Twin · 4.0

Open **Team coverage → Try practice repo**. Select a contributor and search for `payments`. The practice repo uses local search only. For your own project, sign in and import Git history in Team coverage. Choose a contributor, then search by file, symbol or note keyword. Up to 12 matches appear, ranked by keyword hits and commit touches. Search ignores words shorter than three characters.

**Ask Workers AI** sends the question and up to four matched paths for server-side retrieval of project metadata and saved handover excerpts. Check the draft against the linked files. The selection does not establish who wrote a note. No model training or new database migration is required. Keep your existing Cloudflare bindings and database ID when upgrading.


**Can a teammate find the right file when the maintainer is away?**

KeepMind maps repository imports and measures how a handover note changes search results. It also helps developers trace possible change impact and plan regression tests.

[Try the live demo](https://keepmind-ai.shirs-nandhakumar-40e.workers.dev/) · [Explore the source](src/) · Version 4.2.0

## Try it without an account

Select **Try the live example** on the homepage. The FastAPI example asks “How do I reject a missing order with a 404?”

The first search uses indexed code metadata. The second includes a handover explaining how to raise an HTTP exception. The search question itself stays out of the index. In this example, `exceptions.py` moves from **No match** to **#1**. This measures retrieval for one sample question.

![FastAPI handover search before and after adding a note](screenshots/retrieval.webp)

## Trace change impact

Choose **Explore FastAPI**, scroll to **Knowledge risk heatmap** and open `exceptions.py`. In the included snapshot, 11 modules import it directly. One more reaches it through `openapi/docs.py → encoders.py → exceptions.py`.

KeepMind follows reverse imports breadth-first and counts each file at its shortest distance. Workers AI can select test categories for up to 40 importers. The graph determines the file list. Suggestions require review and no tests run automatically.

![Direct and indirect imports with suggested regression tests](screenshots/impact.webp)

## Run locally

Use Node.js 24 with built-in SQLite. From the repository root, run

```sh
node dev.js
```

Open [localhost on port 5173](http://127.0.0.1:5173). The development server builds the Worker and uses a temporary in-memory database. Restarting clears local data. Use the guest sample for a quick tour. Cloud AI and GitHub authorization require separate configuration.

## Build and test

```sh
node build.js
node test.js
```

For additional checks in Bash or Git Bash, run

```bash
for file in check*.js; do node "$file" || exit 1; done
```

## Project structure

| Path | Responsibility |
| --- | --- |
| [src/client.js](src/client.js) | Indexing, search, handovers and reports |
| [src/dashboard.js](src/dashboard.js) | Dependency paths, onboarding and test plans |
| [src/api.js](src/api.js) | Worker routes and account-scoped data |
| [src/integrations.js](src/integrations.js) | Repository imports and AI requests |
| [src/connect.js](src/connect.js) | GitHub App connection |
| [src/monitor.js](src/monitor.js) | Scheduled snapshot checks |
| [build.js](build.js) | Combines source files into worker.js |

## Hosting and data

The hosted app uses Cloudflare Workers, D1 and Workers AI. For a separate deployment, configure your own D1 database using schema.sql and auth.sql, replace the database ID placeholder in wrangler.jsonc and bind DB and AI. Update the deployment origin in src/connect.js before using your own GitHub App. Configure GH_CLIENT_ID and GH_CLIENT_SECRET in the Worker environment. Scheduled checks require a Cron Trigger.

Use authorized repositories only. Saved workspace data includes indexed metadata and handovers. AI requests can include selected source excerpts or notes. Review the preview and remove sensitive information before sending. Never commit credentials or private keys.

Built by [Nandha Kumar P](https://github.com/nandha-001) · AI & Data Science
