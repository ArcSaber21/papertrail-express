import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { once } from "node:events";
import { createApp } from "./api";
import { addDays, describe, topTen, type Row } from "./rules";

test("count from next weekday across year, weekend and leap day", () => {
  assert.equal(addDays("2026-12-24", 10), "2027-01-07");
  assert.equal(addDays("2027-01-02", 1), "2027-01-04");
  assert.equal(addDays("2024-02-28", 1), "2024-02-29");
});
const db = new DatabaseSync(":memory:");
const server = createApp(db, "2027-01-11").listen(0);
test.after(() => {
  server.close();
  db.close();
});
async function request(path: string, body?: unknown, status = 200) {
  if (!server.listening) await once(server, "listening");
  const addr = server.address();
  assert.ok(addr && typeof addr !== "string");
  const res = await fetch(
    "http://localhost:" + addr.port + "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  assert.equal(res.status, status);
  return res.json();
}
test("risk includes today and two working days, excludes delivered", async () => {
  const { rows, queue }: { rows: Row[]; queue: string[] } =
    await request("orders");
  assert.equal(rows.filter((x) => x.status === "Late").length, 4);
  assert.equal(rows.filter((x) => x.status === "At risk").length, 4);
  assert.equal(describe(rows[1], "2027-01-08").status, "At risk");
  assert.equal(rows[4].status, "Complete");
  assert.equal(queue.length, 10);
  assert.ok(!queue.includes("PT-1005"));
  assert.equal(topTen(rows)[0].reference, "PT-1009");
  assert.ok(queue.includes("PT-1011"));
  assert.ok(!queue.includes("PT-1004"));
});
test("reject invalid requests, preserve hold stage and record only committed changes", async () => {
  const path = "orders/PT-1001";
  const base = { actor: "Alex", version: 0, action: "hold" };
  for (const patch of [
    {},
    { reason: " " },
    { action: "resume" },
    { action: "advance", stage: "DELIVERED" },
    { actor: " ", reason: "x" },
  ])
    await request(path, { ...base, ...patch }, 400);
  await request("orders/PT-1005", { ...base, reason: "x" }, 400);
  await request(path, { ...base, reason: "Verify ID" });
  await request(path, { ...base, version: 1, action: "advance" }, 400);
  await request(path, { ...base, version: 1, reason: "Again" }, 400);
  assert.equal(
    (await request(path, { ...base, version: 1, action: "resume" })).stage,
    "SUBMITTED",
  );
  await request(path, { ...base, action: "advance" }, 409);
  assert.equal(
    (await request(path, { ...base, version: 2, action: "advance" })).stage,
    "ISSUED",
  );
  const log = await request(path + "/history");
  assert.equal(log.length, 3);
  assert.equal(log[2].reason, "Verify ID");
  assert.equal(log[0].actor, "Alex");
});
test("customer response has only public fields and normalizes both keys", async () => {
  assert.deepEqual(
    await request("track", {
      reference: " pt-1003 ",
      email: " MEI.tanaka@example.com",
    }),
    { reference: "PT-1003", service: "FINGERPRINT", stage: "RECEIVED" },
  );
  await request("track", { reference: "PT-1004", email: "wrong" }, 404);
});
