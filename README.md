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

Both [node:sqlite](https://nodejs.org/docs/latest-v24.x/api/sqlite.html) and [Zod](https://zod.dev/basics) were new to me. I used Codex to explore two questions that came up in the order update flow.

**What happens if someone clicks twice?** The confusing part of SQLite’s `run()` result is that a statement can succeed even when it updates zero rows. Codex ran the same update twice against an in-memory table, both times expecting version 0. The first update changed one row and increased the version to 1. The second changed zero rows. That’s why [the API](api.ts) checks `result.changes` before writing history. The [double-submission test](app.test.ts) verifies that the second request returns HTTP 409 and the order has just one history entry.

**Can a required reason contain only spaces?** TypeScript treats three spaces as a valid string. Codex compared two Zod schemas using that input. With `.min(1).trim()`, validation passed and produced an empty string. With `.trim().min(1)`, validation failed. PaperTrail uses the second order for both operator names and hold reasons.

## AI use, verification and time

I used OpenAI Codex to build the app, transcribe the sample data, write tests and documentation, and produce the captioned walkthrough. Codex ran the setup commands from a clean clone and checked the desktop and mobile layouts in Chromium. It also put PT-1003 on hold, verified that the customer view hid the internal reason, resumed the order and advanced it to Documents checked. All seven automated tests passed.

Codex initially expected three late orders. The failing test prompted a recount for PT-1010. Its seven working days after 30 December were 31 December and 1, 4, 5, 6, 7 and 8 January. It was still at Issued on 11 January, so it was the fourth late order. Codex corrected the test expectation and kept the deadline calculation unchanged.

The initial automated build, tests and walkthrough took roughly ten minutes. That estimate excludes repository setup and personal review.

## Limits and next steps

This demo uses fictional data. Operations endpoints have no authentication. Anyone with access can read and change orders, and a typed name is unverified. Keep it local. Before public deployment, restrict staff routes, rate-limit lookups and add customer verification. For a larger queue, move filtering into SQL and add pagination. The current list refreshes after local edits or a reload. A second operator’s edits are detected on save.

Start a code walkthrough with `transition` in `rules.ts`, then follow the version-checked transaction in `api.ts`. The client lives in `main.tsx` and `server.ts` serves both pages and the API.
