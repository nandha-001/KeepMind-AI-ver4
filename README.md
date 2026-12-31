# KeepMind AI

## V6 — Company accounts and evidence workspace

[Product website](https://keepmind-lab-nk26.solarhoney256.chatgpt.site) · [Live guest demo](https://keepmind-lab-nk26.solarhoney256.chatgpt.site/demo) · [Login](https://keepmind-lab-nk26.solarhoney256.chatgpt.site/login) · [V6 source and tests](company-v6/)

V6 adds a public product landing and recruiter demo, platform-managed authentication, email-bound one-use invitations, persistent D1 company records, three role-based access levels, evidence retrieval, personal history, review/audit records, profile settings, and downloadable reports. Each account is automatically scoped to its own company; the guest demo combines the fictional records without an industry selection screen. Local synthetic multi-tenant/API tests are included. This is a portfolio prototype, not a production security or accuracy certification.

Run V6 locally using Node.js 24: `cd company-v6 && node dev.js` (guest demo) and `node company-test.js` (synthetic identities). Hosted authentication is platform-managed; local demo does not impersonate live accounts.


## V5 — Business Evidence Workspace

**New:** [Try the public business intelligence demo](https://keepmind-lab-nk26.solarhoney256.chatgpt.site) · [Source and reproducible benchmark](business-evidence/)

The companion V5 workspace extends engineering knowledge continuity to manufacturing, IT service and business operations. It uses transparent evidence retrieval, source excerpts, a conservative abstention gate, custom evaluation cases and human review. The bundled fictional regression suite achieved 26/27 correct case decisions versus 18/27 for a plain keyword baseline; this is not production accuracy. The original engineering version below is preserved.

## V4 — Engineering knowledge continuity

**How do you find the right file when the teammate who wrote it is away?**

KeepMind lets developers attach practical notes to code, search for answers in everyday language and see which files might be affected by a change.

[**Try the live demo**](https://keepmind-ai.shirs-nandhakumar-40e.workers.dev/) · [Explore the source](src/) · [Run locally](#run-locally)

Built by [Nandha Kumar P](https://github.com/nandha-001) · JavaScript · Cloudflare Workers · D1 · Workers AI

## Try one question without signing in

Click **Try the live example** on the homepage. KeepMind runs the same question twice on a sample FastAPI project.

> How do I reject a missing order with a 404?

| What the search can use | Result for `exceptions.py` |
| --- | --- |
| File names and code symbols | No match |
| The same information plus a teammate’s note | First result |

The note connects the words “missing order” to the exception used in the code. The search excludes the saved question itself. This result demonstrates one example, not an overall accuracy score.

![Search results before and after adding a handover note](screenshots/retrieval.webp)

## Explore a team handover

Open **Digital Twin → Try practice repo** and select **Ananya**. In this fictional checkout team, Ananya is the only recorded contributor to `payments.py`. Two other files use it, and it has no handover note. That makes it a useful place to start documenting.

- **Handover lab** lets you write a note, add a verification step and check whether a teammate’s question finds the intended file.
- **Digital Twin** shows files a contributor changed and builds a learning checklist. Git history can be incomplete and cannot establish expertise.
- **AI assistant** helps signed-in users draft documentation from selected project evidence. Review drafts against the source before sharing.

## Trace change impact

Choose **Explore sample project**, expand **More details**, scroll to **Knowledge risk heatmap** and open `exceptions.py`. In the included snapshot, 11 modules import it directly. One more reaches it through `openapi/docs.py → encoders.py → exceptions.py`.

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
| [src/studio.js](src/studio.js) | Digital Twin, onboarding checklists and documentation export |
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

