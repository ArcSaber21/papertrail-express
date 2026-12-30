# PaperTrail

A small document-order tracker built with TypeScript, React, Express, Zod and SQLite. The operations view answers “What needs attention?” and the customer view answers “What happens next?”

## Run locally

Use Node.js 24 LTS with npm. From the repository root run these three commands.

```sh
npm ci
npm test
npm start
```

Open [Orders](http://localhost:3000) or [Track order](http://localhost:3000/track). Try `PT-1003` with `mei.tanaka@example.com`. Select any order to make a change. Type your name for the audit log. The browser remembers it for that tab.

The server builds the client and imports `orders.json` into `orders.sqlite` on first start. Restarting preserves changes. Use a new `DB_FILE` path to try a fresh copy. Tests use in-memory SQLite and run a TypeScript check first.

The default business date is **Monday 11 January 2027**. Override it in one place with the `TODAY` environment variable, e.g. `TODAY=2027-01-13 npm start`. Use `PORT` to change the default port of 3000.

## Decisions and messy data

- Count weekdays after receipt in UTC. Ignore holidays, including New Year’s Day. A Saturday receipt starts counting on Monday. Due today is at risk. Late starts the next calendar day. Delivery clears both flags. On the initial date, 11 orders are open, four late and four at risk.
- Holds leave deadlines unchanged, so held orders can also be late. Resuming starts a new period in the restored stage. Business dates use the scenario clock. History records real UTC timestamps displayed in local time, so events can be distinguished even when the scenario date stays fixed.
- PT-1009 lacks a reason. Keep its original hold, flag the missing information and allow release. Require a nonblank reason for every new hold. The seed is a snapshot, so history starts with the first app change.
- PT-1007 and PT-1008 share an email, service and receipt date. Flag possible duplicates in the drawer and keep both references until a human confirms.
- Trim and lowercase emails at import and lookup. Trim and uppercase references at lookup. A mismatch gets one generic error. The customer query selects only reference, service and stage. Service targets are internal planning dates.
- The API accepts an action, actor and version, plus a reason for holds. Zod rejects extra fields. The server derives the destination. An update must match the stored version, and the change and history entry commit together.

## Which ten at 9 am?

**Today’s 10** takes open orders and sorts by the earlier of the service due date and the customer’s requested date. Ties go to the order waiting longest in its current stage, then to the lower reference. Take the first ten. A hold can still warrant a call. Each row explains which deadline drove its rank.

Noah’s certificate is due on 22 January, but he needs it on the 14th. He makes the list even though his service status is still on track. Lucas, due on the 18th with no earlier request, falls just outside.

The ranking can waste two slots on Priya if her orders are duplicates. I’d ask the lead which holds she can resolve herself, and whether following up on two related orders counts as one task.

## Learning notes

Both [node:sqlite](https://nodejs.org/docs/latest-v24.x/api/sqlite.html) and [Zod](https://zod.dev/basics) are new to me. The implementation gives two small experiments to work through.

1. Follow the database setup in `api.ts` and the in-memory test server in `app.test.ts`. The same prepared statements work with a file and with `:memory:`. A subtle point is that a successful SQL statement can update zero rows. Check `changes` before writing history. The duplicate-submission test demonstrates why.
2. Compare the strict request schema with the typed `Order` in `rules.ts`. TypeScript checks project code, but an HTTP caller can send arbitrary JSON. Zod's `safeParse` validates that input at runtime. Trimming before the minimum-length check catches a space-only reason.

**Applicant reflection to complete before submission** — Describe which experiment you actually tried, what confused you and how you resolved it.

## AI use and checks

OpenAI Codex generated the implementation, seed transcription, tests, documentation and captioned walkthrough. It ran the project from a clean clone, checked desktop and mobile layouts in Chromium, exercised filters, holds, resume, advancement and customer lookup, and ran the API tests. Its initial expected count missed PT-1010. Counting seven weekdays from 30 December gives 8 January, so the issued order was late on Monday. The expectation was corrected to four.

**Personal review to complete** — Record what you checked yourself and any changes you made. The automated build session took roughly ten minutes. Add your own review and practice time separately.

## Limits and next steps

This demo uses fictional data. Operations endpoints have no authentication. Anyone with access can read and change orders, and a typed name is unverified. Keep it local. Before public deployment, restrict staff routes, rate-limit lookups and add customer verification. For a larger queue, move filtering into SQL and add pagination. The current list refreshes after local edits or a reload. A second operator’s edits are detected on save.

Start a code walkthrough with `transition` in `rules.ts`, then follow the version-checked transaction in `api.ts`. The client lives in `main.tsx` and `server.ts` serves both pages and the API.
