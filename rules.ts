export const stages = [
  "RECEIVED",
  "DOCS_CHECKED",
  "SUBMITTED",
  "ISSUED",
  "DELIVERED",
] as const;
export type Stage = (typeof stages)[number] | "ON_HOLD";
export const targets = { POLICE_CERT: 10, APOSTILLE: 7, FINGERPRINT: 3 };
export interface Order {
  reference: string;
  customerName: string;
  email: string;
  service: keyof typeof targets;
  receivedOn: string;
  stage: Stage;
  stageSince: string;
  neededBy: string | null;
  heldFrom: Stage | null;
  holdReason: string | null;
  version: number;
}
export function addDays(start: string, count: number) {
  const d = new Date(start + "T00:00:00Z");
  while (count > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    const weekday = d.getUTCDay();
    if (weekday !== 0 && weekday !== 6) count--;
  }
  return d.toISOString().slice(0, 10);
}
export function describe(o: Order, today: string) {
  const due = addDays(o.receivedOn, targets[o.service]);
  const status =
    o.stage === "DELIVERED"
      ? "Complete"
      : due < today
        ? "Late"
        : due <= addDays(today, 2)
          ? "At risk"
          : "On track";
  const priority = o.neededBy && o.neededBy < due ? o.neededBy : due;
  return { ...o, due, status, priority };
}
export type Row = ReturnType<typeof describe>;
export function topTen(rows: Row[]) {
  return rows
    .filter((o) => o.stage !== "DELIVERED")
    .sort(
      (a, b) =>
        a.priority.localeCompare(b.priority) ||
        a.stageSince.localeCompare(b.stageSince) ||
        a.reference.localeCompare(b.reference),
    )
    .slice(0, 10);
}
export function transition(
  o: Order,
  action: "advance" | "hold" | "resume",
  reason?: string,
): Stage | null {
  if (o.stage === "DELIVERED") return null;
  if (o.stage === "ON_HOLD") return action === "resume" ? o.heldFrom : null;
  if (action === "hold" && reason?.trim()) return "ON_HOLD";
  if (action === "advance") return stages[stages.indexOf(o.stage) + 1];
  return null;
}
