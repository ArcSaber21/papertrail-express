import express from "express";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { describe, topTen, transition, type Order } from "./rules";

const change = z.strictObject({
  actor: z.string().trim().min(1).max(80),
  action: z.enum(["advance", "hold", "resume"]),
  reason: z.string().trim().min(1).max(500).optional(),
  version: z.number().int().nonnegative(),
});
const lookup = z.strictObject({
  reference: z.string().trim().toUpperCase(),
  email: z.string().trim().toLowerCase(),
});

function atomic(db: DatabaseSync, run: () => void) {
  db.exec("BEGIN IMMEDIATE");
  try {
    run();
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

export function createApp(
  db: DatabaseSync,
  today = process.env.TODAY ?? "2027-01-11",
) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(today) ||
    new Date(today).toISOString().slice(0, 10) !== today
  )
    throw Error("Invalid TODAY");
  db.exec(`CREATE TABLE IF NOT EXISTS orders(
 reference TEXT PRIMARY KEY,customerName TEXT,email TEXT,service TEXT,receivedOn TEXT,
 stage TEXT,stageSince TEXT,neededBy TEXT,heldFrom TEXT,holdReason TEXT,version INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS events(
 id INTEGER PRIMARY KEY,reference TEXT REFERENCES orders(reference),previous TEXT,stage TEXT,actor TEXT,reason TEXT,at TEXT);`);
  atomic(db, () => {
    if (db.prepare("SELECT 1 FROM orders LIMIT 1").get()) return;
    const insert = db.prepare(
      "INSERT INTO orders VALUES(?,?,?,?,?,?,?,?,?,?,0)",
    );
    const seed: Order[] = JSON.parse(readFileSync("orders.json", "utf8"));
    for (const o of seed)
      insert.run(
        o.reference,
        o.customerName,
        o.email.trim().toLowerCase(),
        o.service,
        o.receivedOn,
        o.stage,
        o.stageSince,
        o.neededBy,
        o.heldFrom,
        o.holdReason,
      );
  });
  const app = express();
  app.use(
    "/api",
    (_, res, next) => {
      res.set("Cache-Control", "no-store");
      next();
    },
    express.json({ limit: "8kb" }),
  );
  app.get("/api/orders", (_, res) => {
    const orders = db
      .prepare("SELECT * FROM orders ORDER BY reference")
      .all() as unknown as Order[];
    const rows = orders.map((o) => describe(o, today));
    res.json({ today, rows, queue: topTen(rows).map((o) => o.reference) });
  });
  app.get("/api/orders/:ref/history", (req, res) => {
    res.json(
      db
        .prepare("SELECT * FROM events WHERE reference=? ORDER BY id DESC")
        .all(req.params.ref),
    );
  });
  app.post("/api/orders/:ref", (req, res) => {
    const input = change.safeParse(req.body);
    if (!input.success)
      return res
        .status(400)
        .json({ error: "Check your name, action and reason." });
    const { action, actor, reason, version } = input.data;
    const order = db
      .prepare("SELECT * FROM orders WHERE reference=?")
      .get(req.params.ref) as unknown as Order | undefined;
    if (!order) return res.sendStatus(404);
    const next = transition(order, action, reason);
    if (!next || (reason && action !== "hold"))
      return res
        .status(400)
        .json({
          error: "Invalid move or missing hold reason. Refresh and try again.",
        });
    const holding = next === "ON_HOLD";
    let saved = false;
    atomic(db, () => {
      const result = db
        .prepare(
          `UPDATE orders SET stage=?, stageSince=?, heldFrom=?, holdReason=?, version=version+1 WHERE reference=? AND version=?`,
        )
        .run(
          next,
          today,
          holding ? order.stage : null,
          holding ? reason! : null,
          order.reference,
          version,
        );
      if (!result.changes) return;
      db.prepare(
        "INSERT INTO events(reference,previous,stage,actor,reason,at) VALUES(?,?,?,?,?,?)",
      ).run(
        order.reference,
        order.stage,
        next,
        actor,
        reason ?? null,
        new Date().toISOString(),
      );
      saved = true;
    });
    if (!saved)
      return res
        .status(409)
        .json({ error: "Order changed. Close and reopen to review it." });
    res.json({ stage: next });
  });
  app.post("/api/track", (req, res) => {
    const input = lookup.safeParse(req.body);
    const result =
      input.success &&
      db
        .prepare(
          "SELECT reference,service,stage FROM orders WHERE reference=? AND email=?",
        )
        .get(input.data.reference, input.data.email);
    if (!result)
      return res
        .status(404)
        .json({ error: "No match. Check your order reference and email." });
    res.json(result);
  });
  return app;
}
