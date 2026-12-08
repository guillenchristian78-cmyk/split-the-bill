"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { money, supabase, type SavedSplit } from "@/lib/supabase";
import { useRequireSession } from "../AuthProvider";
import AppHeader from "../AppHeader";

type Load =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "done"; splits: SavedSplit[] };

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

export default function HistoryPage() {
  const { ready } = useRequireSession();
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    supabase
      .from("splits")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (!active) return;
        setLoad(
          error
            ? { kind: "error", message: error.message }
            : { kind: "done", splits: (data ?? []) as SavedSplit[] },
        );
      });
    return () => {
      active = false;
    };
  }, [ready]);

  const remove = async (split: SavedSplit) => {
    const label = split.title || `the split from ${when(split.created_at)}`;
    if (!window.confirm(`Delete ${label}? This can't be undone.`)) return;
    setDeleting(split.id);
    const { error } = await supabase.from("splits").delete().eq("id", split.id);
    setDeleting(null);
    if (error) {
      window.alert(`Couldn't delete: ${error.message}`);
      return;
    }
    setLoad((l) =>
      l.kind === "done" ? { ...l, splits: l.splits.filter((s) => s.id !== split.id) } : l,
    );
  };

  if (!ready) {
    return (
      <main>
        <p className="hint">Loading…</p>
      </main>
    );
  }

  return (
    <main>
      <AppHeader title="History" subtitle="Every split you've saved, newest first." />

      {load.kind === "loading" && <p className="hint" style={{ marginTop: 20 }}>Loading your splits…</p>}

      {load.kind === "error" && (
        <section className="card">
          <p className="warn" style={{ marginTop: 0 }}>
            Couldn&apos;t load your history: {load.message}
          </p>
          <p className="hint">
            If this says the table doesn&apos;t exist, run <code>supabase/schema.sql</code> in the
            Supabase SQL Editor.
          </p>
        </section>
      )}

      {load.kind === "done" && load.splits.length === 0 && (
        <section className="card empty">
          <p>No saved splits yet.</p>
          <p className="hint">
            Split a bill and press <strong>Save</strong> to keep it here.
          </p>
          <Link className="button primary" href="/" style={{ marginTop: 14 }}>
            Start a split
          </Link>
        </section>
      )}

      {load.kind === "done" &&
        load.splits.map((s) => (
          <section className="card" key={s.id}>
            <div className="history-head">
              <div>
                <h3>{s.title || "Untitled split"}</h3>
                <p className="hint" style={{ marginTop: 2 }}>
                  {when(s.created_at)} · {s.mode === "even" ? "Split evenly" : "Split by item"} ·{" "}
                  {s.people.length} {s.people.length === 1 ? "person" : "people"}
                </p>
              </div>
              <div className="history-total">
                <span>Total</span>
                <strong>{money(s.total_cents)}</strong>
              </div>
            </div>

            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Food</th>
                  <th>Tax</th>
                  <th>Tip</th>
                  <th>Owes</th>
                </tr>
              </thead>
              <tbody>
                {s.people.map((p, i) => (
                  <tr key={i}>
                    <td>{p.name}</td>
                    <td>{money(p.food)}</td>
                    <td>{money(p.tax)}</td>
                    <td>{money(p.tip)}</td>
                    <td className="owe">{money(p.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {s.items && s.items.length > 0 && (
              <details className="items-detail">
                <summary>Items ({s.items.length})</summary>
                <ul>
                  {s.items.map((it, i) => (
                    <li key={i}>
                      <span>
                        {it.name}
                        <span className="hint"> — {it.sharedBy.join(", ") || "nobody"}</span>
                      </span>
                      <span>{money(it.price)}</span>
                    </li>
                  ))}
                </ul>
              </details>
            )}

            <div className="history-foot">
              <span className="hint" style={{ marginTop: 0 }}>
                Subtotal {money(s.subtotal_cents)} · Tax {money(s.tax_cents)} · Tip{" "}
                {Number(s.tip_percent)}% ({money(s.tip_cents)})
              </span>
              <button
                className="icon danger"
                onClick={() => remove(s)}
                disabled={deleting === s.id}
              >
                {deleting === s.id ? "Deleting…" : "Delete"}
              </button>
            </div>
          </section>
        ))}
    </main>
  );
}
