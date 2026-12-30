import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Layers,
  ListOrdered,
  LayoutGrid,
  ArrowUpRight,
  CalendarDays,
  Search,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Clock3,
  Pause,
  Inbox,
  FileCheck2,
  Send,
  BadgeCheck,
  CircleCheck,
  CirclePause,
  X,
  ArrowRight,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ListFilter,
  History,
  Files,
} from "lucide-react";
import { stages, type Stage, type Row } from "./rules";
import "@fontsource-variable/inter";
import "./style.css";

const names = {
  RECEIVED: "Received",
  DOCS_CHECKED: "Documents checked",
  SUBMITTED: "Submitted",
  ISSUED: "Issued",
  DELIVERED: "Delivered",
  ON_HOLD: "On hold",
};
const icons = {
  RECEIVED: Inbox,
  DOCS_CHECKED: FileCheck2,
  SUBMITTED: Send,
  ISSUED: BadgeCheck,
  DELIVERED: CircleCheck,
  ON_HOLD: CirclePause,
};
const services = {
  POLICE_CERT: "Police certificate",
  APOSTILLE: "Apostille",
  FINGERPRINT: "Fingerprinting",
};
type Data = { today: string; rows: Row[]; queue: string[] };
type Log = {
  id: number;
  actor: string;
  previous: Stage;
  stage: Stage;
  at: string;
  reason: string | null;
};
const date = (s: string) =>
  new Date(s).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Please try again.");
  return data;
}
function Brand() {
  return (
    <strong className="brand">
      <Layers size={30} strokeWidth={2.6} />
      PaperTrail
    </strong>
  );
}
function Status({ o }: { o: Row }) {
  return <span className={"badge " + o.status.split(" ")[0]}>{o.status}</span>;
}
function StageLabel({ stage }: { stage: Stage }) {
  const Icon = icons[stage];
  return (
    <span className="stage">
      <Icon className={stage} size={17} />
      {names[stage]}
    </span>
  );
}
function Filter({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Record<string, string>;
  onChange: (v: string) => void;
}) {
  return (
    <label className="filter">
      {label === "All stages" ? <Layers /> : <ListFilter />}
      {options[value] || label}
      <ChevronDown />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{label}</option>
        {Object.entries(options).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}
function Dashboard({ initial }: { initial: Data }) {
  const [data, setData] = useState(initial);
  const { today, rows, queue } = data;
  const [focus, setFocus] = useState(false),
    [search, setSearch] = useState(""),
    [stage, setStage] = useState(""),
    [status, setStatus] = useState(""),
    [current, select] = useState(""),
    [sort, setSort] = useState(0);
  const active = rows.find((o) => o.reference === current);
  function reset() {
    setSearch("");
    setStage("");
    setStatus("");
    setSort(0);
  }
  const visible = (
    focus ? queue.map((ref) => rows.find((o) => o.reference === ref)!) : rows
  ).filter(
    (o) =>
      (!stage || stage === o.stage) &&
      (!status ||
        (status === "Open" ? o.stage !== "DELIVERED" : status === o.status)) &&
      [o.customerName, o.reference, o.email, services[o.service]]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  if (sort) visible.sort((a, b) => sort * a.due.localeCompare(b.due));
  const stats = [
    {
      title: "Open orders",
      count: rows.filter((o) => o.stage !== "DELIVERED").length,
      key: "Open",
      Icon: Files,
    },
    {
      title: "Late",
      count: rows.filter((o) => o.status === "Late").length,
      key: "Late",
      Icon: CircleAlert,
    },
    {
      title: "At risk",
      count: rows.filter((o) => o.status === "At risk").length,
      key: "At risk",
      Icon: Clock3,
    },
    {
      title: "On hold",
      count: rows.filter((o) => o.stage === "ON_HOLD").length,
      key: "ON_HOLD",
      Icon: Pause,
    },
  ];
  return (
    <>
      <header>
        <nav>
          <Brand />
          <div className="tabs">
            {["Orders", "Today’s 10"].map((t, i) => (
              <button
                key={t}
                className={focus === !!i ? "selected" : ""}
                onClick={() => {
                  reset();
                  setFocus(!!i);
                }}
              >
                {i ? <ListOrdered /> : <LayoutGrid />}
                {t}
              </button>
            ))}
          </div>
          <a href="/track">
            Track order <ArrowUpRight />
          </a>
          <b className="profile">OP</b>
        </nav>
      </header>
      <main>
        <div className="title">
          <h1>{focus ? "Today’s 10" : "Orders"}</h1>
          <span>
            <CalendarDays />
            {new Date(today).toLocaleDateString("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
              timeZone: "UTC",
            })}
          </span>
        </div>
        {focus ? (
          <p>
            Ranked by the earlier of the service due date and the customer’s
            requested date. Older stages break ties.
          </p>
        ) : (
          <section className="stats">
            {stats.map(({ title, key, Icon, count }) => {
              const pressed = key === stage || key === status;
              return (
                <button
                  key={key}
                  aria-pressed={pressed}
                  onClick={() => {
                    reset();
                    if (!pressed)
                      (key === "ON_HOLD" ? setStage : setStatus)(key);
                  }}
                >
                  <div>
                    {title}
                    <strong>{count}</strong>
                  </div>
                  <i>
                    <Icon size={24} />
                  </i>
                </button>
              );
            })}
          </section>
        )}
        <section className="panel">
          <div className="toolbar">
            <label className="search">
              <Search />
              <input
                aria-label="Search orders"
                type="search"
                placeholder="Search orders..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            {(search || stage || status || sort !== 0) && (
              <button className="clear" onClick={reset}>
                Reset
              </button>
            )}
            <Filter
              label="All stages"
              value={stage}
              options={names}
              onChange={setStage}
            />
            <Filter
              label="All statuses"
              value={status}
              options={{
                Open: "Open",
                Late: "Late",
                "At risk": "At risk",
                "On track": "On track",
                Complete: "Complete",
              }}
              onChange={setStatus}
            />
          </div>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {focus && <th>Rank</th>}
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Service</th>
                  <th>Stage</th>
                  <th>
                    <button
                      onClick={() =>
                        setSort(sort === 1 ? -1 : sort === -1 ? 0 : 1)
                      }
                    >
                      Due date{" "}
                      {sort === 1 ? (
                        <ArrowUp />
                      ) : sort === -1 ? (
                        <ArrowDown />
                      ) : (
                        <ArrowUpDown />
                      )}
                    </button>
                  </th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {visible.map((o) => (
                  <tr key={o.reference} onClick={() => select(o.reference)}>
                    {focus && <td>#{queue.indexOf(o.reference) + 1}</td>}
                    <td>
                      <button className="ref">{o.reference}</button>
                    </td>
                    <td>
                      <div className="person">
                        <b
                          className={
                            "avatar a" + (o.customerName.charCodeAt(0) % 7)
                          }
                        >
                          {o.customerName.split(" ").map((x) => x[0])}
                        </b>
                        {o.customerName}
                      </div>
                    </td>
                    <td>{services[o.service]}</td>
                    <td>
                      <StageLabel stage={o.stage} />
                    </td>
                    <td>
                      {date(o.due)}
                      {focus && (
                        <small>
                          {o.priority < o.due
                            ? "Needed " + date(o.priority)
                            : "Service deadline"}
                        </small>
                      )}
                    </td>
                    <td>
                      <Status o={o} />
                    </td>
                    <td>
                      <ChevronRight />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!visible.length && (
            <p>
              No matching orders.{" "}
              <button className="clear" onClick={reset}>
                Clear filters
              </button>
            </p>
          )}
          <footer>
            Showing {visible.length} of {focus ? queue.length : rows.length}{" "}
            orders
          </footer>
        </section>
      </main>
      {active && (
        <Detail
          o={active}
          rows={rows}
          close={() => select("")}
          refresh={async () => setData(await api<Data>("orders"))}
        />
      )}
    </>
  );
}
function Detail({
  o,
  rows,
  close,
  refresh,
}: {
  o: Row;
  rows: Row[];
  close: () => void;
  refresh: () => Promise<void>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [logs, setLogs] = useState<Log[]>([]),
    [actor, setActor] = useState(sessionStorage.actor || ""),
    [holding, hold] = useState(false),
    [reason, setReason] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  useEffect(() => {
    api<Log[]>("orders/" + o.reference + "/history")
      .then(setLogs)
      .catch(() => setError("Cannot load history."));
  }, [o.version]);
  const duplicate = rows.find(
    (x) =>
      x.reference !== o.reference &&
      x.email === o.email &&
      x.receivedOn === o.receivedOn &&
      x.service === o.service,
  );
  const next =
    o.stage === "ON_HOLD" ? o.heldFrom : stages[stages.indexOf(o.stage) + 1];
  async function save() {
    setBusy(true);
    setError("");
    try {
      sessionStorage.actor = actor.trim();
      await api("orders/" + o.reference, {
        actor,
        action: holding ? "hold" : o.stage === "ON_HOLD" ? "resume" : "advance",
        reason: holding ? reason : undefined,
        version: o.version,
      });
      hold(false);
      setReason("");
      await refresh();
    } catch (e) {
      setError((e as Error).message);
      await refresh().catch(() => {});
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      aria-label="Order details"
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <article>
        <div className="title">
          <h2>{o.reference}</h2>
          <Status o={o} />
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        <h3>{o.customerName}</h3>
        {o.email}
        <dl>
          {Object.entries({
            Service: services[o.service],
            Stage: <StageLabel stage={o.stage} />,
            Since: date(o.stageSince),
            Received: date(o.receivedOn),
            "Due date": date(o.due),
            "Needed by": o.neededBy ? date(o.neededBy) : "Unspecified",
          }).map(([key, value]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {duplicate && (
          <aside>
            Possible duplicate of {duplicate.reference}. Verify before
            processing.
          </aside>
        )}
        {o.stage === "ON_HOLD" && (
          <aside>
            {o.holdReason ||
              "No reason recorded at import. Follow up with operations."}
          </aside>
        )}
        {next && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <label>
              Your name
              <input
                required
                maxLength={80}
                placeholder="For order history"
                value={actor}
                onChange={(e) => setActor(e.target.value)}
              />
            </label>
            {holding && (
              <label>
                Hold reason
                <textarea
                  required
                  maxLength={500}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
            )}
            <div className="actions">
              <button
                className="primary"
                disabled={busy || !actor.trim() || (holding && !reason.trim())}
              >
                {holding
                  ? "Confirm hold"
                  : (o.stage === "ON_HOLD" ? "Resume" : "Move") +
                    " → " +
                    names[next]}
              </button>
              {o.stage !== "ON_HOLD" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => hold(!holding)}
                >
                  {holding ? "Cancel" : "Put on hold"}
                </button>
              )}
            </div>
          </form>
        )}
        {error && <p role="alert">{error}</p>}
        <h3>
          <History />
          Order history
        </h3>
        {logs.length
          ? logs.map((l) => (
              <p key={l.id}>
                {names[l.previous]} → {names[l.stage]}
                <small>
                  {l.actor} · {new Date(l.at).toLocaleString()}
                </small>
                {l.reason}
              </p>
            ))
          : "No changes since import."}
      </article>
    </dialog>
  );
}
const messages = {
  RECEIVED: "We received your order. We’ll check your documents next.",
  DOCS_CHECKED: "We checked your documents and are preparing to submit them.",
  SUBMITTED:
    "Your application has been submitted. We’re waiting for the issuing office.",
  ISSUED: "Your document is ready. Delivery is next.",
  DELIVERED: "Your document has been delivered.",
  ON_HOLD:
    "Your order is paused. Please contact support with your order reference for next steps.",
};
type PublicOrder = Pick<Row, "stage" | "service" | "reference">;
function Track() {
  const [order, set] = useState<PublicOrder>(),
    [error, fail] = useState("");
  return (
    <main className="track">
      <Brand />
      <article className="panel">
        {order ? (
          <>
            <h2>{services[order.service]}</h2>
            {order.reference}
            <h3>
              <StageLabel stage={order.stage} />
            </h3>
            <p>{messages[order.stage]}</p>
            <button className="clear" onClick={() => set(undefined)}>
              Track another order
            </button>
          </>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              fail("");
              try {
                set(
                  await api<PublicOrder>(
                    "track",
                    Object.fromEntries(new FormData(e.currentTarget)),
                  ),
                );
              } catch (e) {
                fail((e as Error).message);
              }
            }}
          >
            <h1>Track your order</h1>
            <label>
              Order reference
              <input name="reference" required placeholder="PT-1234" />
            </label>
            <label>
              Email address
              <input
                name="email"
                type="email"
                required
                placeholder="you@example.com"
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="primary">
              Track order <ArrowRight />
            </button>
          </form>
        )}
      </article>
    </main>
  );
}
const root = createRoot(document.getElementById("root")!);
if (location.pathname === "/track") {
  document.title = "Track your order · PaperTrail";
  root.render(<Track />);
} else
  api<Data>("orders")
    .then((initial) => root.render(<Dashboard initial={initial} />))
    .catch(() => root.render(<p>Could not load orders. Refresh to retry.</p>));
