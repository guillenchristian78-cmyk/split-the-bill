"use client";

import { useMemo, useState } from "react";
import { money, supabase } from "@/lib/supabase";
import { useRequireSession } from "./AuthProvider";
import AppHeader from "./AppHeader";

type Person = { id: number; name: string };
type Item = { id: number; name: string; price: string; sharedBy: number[] };
type Mode = "even" | "items";

const toCents = (v: string) => {
  const n = parseFloat(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : 0;
};

/** Split `total` cents by `weights` so the parts always add up exactly to `total`. */
function allocate(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0 || total <= 0) return weights.map(() => 0);
  const raw = weights.map((w) => (total * w) / sum);
  const parts = raw.map(Math.floor);
  let left = total - parts.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; left > 0; k = (k + 1) % order.length, left--) parts[order[k].i]++;
  return parts;
}

let nextId = 100;
const newId = () => nextId++;

type SaveStatus = { kind: "idle" | "saving" | "saved" | "error"; message?: string };

export default function Home() {
  const { ready } = useRequireSession();
  const [mode, setMode] = useState<Mode>("even");
  const [people, setPeople] = useState<Person[]>([
    { id: 1, name: "Person 1" },
    { id: 2, name: "Person 2" },
  ]);
  const [subtotal, setSubtotal] = useState("");
  const [items, setItems] = useState<Item[]>([
    { id: 1, name: "", price: "", sharedBy: [1, 2] },
  ]);
  const [tax, setTax] = useState("");
  const [tipPct, setTipPct] = useState("18");
  const [splitTitle, setSplitTitle] = useState("");
  const [save, setSave] = useState<SaveStatus>({ kind: "idle" });

  /* ---------- people ---------- */
  const addPerson = () => {
    const id = newId();
    setPeople((p) => [...p, { id, name: `Person ${p.length + 1}` }]);
    setItems((its) => its.map((it) => ({ ...it, sharedBy: [...it.sharedBy, id] })));
  };
  const renamePerson = (id: number, name: string) =>
    setPeople((p) => p.map((x) => (x.id === id ? { ...x, name } : x)));
  const removePerson = (id: number) => {
    setPeople((p) => p.filter((x) => x.id !== id));
    setItems((its) => its.map((it) => ({ ...it, sharedBy: it.sharedBy.filter((s) => s !== id) })));
  };

  /* ---------- items ---------- */
  const addItem = () =>
    setItems((its) => [
      ...its,
      { id: newId(), name: "", price: "", sharedBy: people.map((p) => p.id) },
    ]);
  const updateItem = (id: number, patch: Partial<Item>) =>
    setItems((its) => its.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  const toggleShare = (itemId: number, personId: number) =>
    setItems((its) =>
      its.map((it) =>
        it.id !== itemId
          ? it
          : {
              ...it,
              sharedBy: it.sharedBy.includes(personId)
                ? it.sharedBy.filter((s) => s !== personId)
                : [...it.sharedBy, personId],
            },
      ),
    );
  const removeItem = (id: number) => setItems((its) => its.filter((it) => it.id !== id));

  /* ---------- math ---------- */
  const result = useMemo(() => {
    const n = people.length;
    let shares: number[]; // each person's share of the subtotal, in cents
    let unassigned = 0;

    if (mode === "even") {
      shares = allocate(toCents(subtotal), people.map(() => 1));
    } else {
      shares = people.map(() => 0);
      for (const it of items) {
        const price = toCents(it.price);
        const who = people.map((p) => (it.sharedBy.includes(p.id) ? 1 : 0));
        if (price > 0 && who.every((w) => w === 0)) unassigned += price;
        allocate(price, who).forEach((c, i) => (shares[i] += c));
      }
    }

    const sub = shares.reduce((a, b) => a + b, 0);
    const taxCents = toCents(tax);
    const pct = parseFloat(tipPct);
    const tipCents = Number.isFinite(pct) && pct > 0 ? Math.round((sub * pct) / 100) : 0;

    // Tax and tip are split in proportion to what each person ordered.
    const taxParts = allocate(taxCents, shares);
    const tipParts = allocate(tipCents, shares);

    const rows = people.map((p, i) => ({
      ...p,
      sub: shares[i],
      tax: taxParts[i],
      tip: tipParts[i],
      total: shares[i] + taxParts[i] + tipParts[i],
    }));

    return { rows, sub, taxCents, tipCents, total: sub + taxCents + tipCents, unassigned, n };
  }, [mode, people, subtotal, items, tax, tipPct]);

  const saveSplit = async () => {
    setSave({ kind: "saving" });
    const pct = parseFloat(tipPct);
    const nameOf = (id: number) => people.find((p) => p.id === id)?.name || "Unnamed";
    const { error } = await supabase.from("splits").insert({
      title: splitTitle.trim() || null,
      mode,
      subtotal_cents: result.sub,
      tax_cents: result.taxCents,
      tip_percent: Number.isFinite(pct) && pct > 0 ? pct : 0,
      tip_cents: result.tipCents,
      total_cents: result.total,
      people: result.rows.map((r) => ({
        name: r.name || "Unnamed",
        food: r.sub,
        tax: r.tax,
        tip: r.tip,
        total: r.total,
      })),
      items:
        mode === "items"
          ? items
              .filter((it) => toCents(it.price) > 0)
              .map((it) => ({
                name: it.name.trim() || "Item",
                price: toCents(it.price),
                sharedBy: it.sharedBy.map(nameOf),
              }))
          : null,
    });
    setSave(
      error
        ? { kind: "error", message: `Couldn't save: ${error.message}` }
        : { kind: "saved", message: "Saved to your history." },
    );
  };

  const reset = () => {
    setSplitTitle("");
    setSave({ kind: "idle" });
    setSubtotal("");
    setItems([{ id: newId(), name: "", price: "", sharedBy: people.map((p) => p.id) }]);
    setTax("");
    setTipPct("18");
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
      <AppHeader
        title="Split the Bill"
        subtitle="Enter the bill, add who's paying, and see what everyone owes."
      />

      <section className="card">
        <h2>How to split</h2>
        <div className="tabs" role="group" aria-label="Split mode">
          <button aria-pressed={mode === "even"} onClick={() => setMode("even")}>
            Evenly
          </button>
          <button aria-pressed={mode === "items"} onClick={() => setMode("items")}>
            By item
          </button>
        </div>
      </section>

      <section className="card">
        <h2>People ({people.length})</h2>
        {people.map((p, i) => (
          <div className="row" key={p.id}>
            <input
              className="grow"
              type="text"
              value={p.name}
              aria-label={`Name of person ${i + 1}`}
              onChange={(e) => renamePerson(p.id, e.target.value)}
            />
            <button
              className="icon"
              aria-label={`Remove ${p.name || "person"}`}
              disabled={people.length <= 1}
              onClick={() => removePerson(p.id)}
            >
              ✕
            </button>
          </div>
        ))}
        <div className="row" style={{ marginTop: 12 }}>
          <button onClick={addPerson}>+ Add person</button>
        </div>
      </section>

      <section className="card">
        <h2>Bill</h2>

        {mode === "even" ? (
          <div>
            <label htmlFor="subtotal">Subtotal (before tax &amp; tip)</label>
            <input
              id="subtotal"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={subtotal}
              onChange={(e) => setSubtotal(e.target.value)}
            />
          </div>
        ) : (
          <div>
            {items.map((it) => (
              <div className="item" key={it.id}>
                <div className="row">
                  <input
                    className="grow"
                    type="text"
                    placeholder="Item name"
                    aria-label="Item name"
                    value={it.name}
                    onChange={(e) => updateItem(it.id, { name: e.target.value })}
                  />
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    aria-label="Item price"
                    style={{ width: 110 }}
                    value={it.price}
                    onChange={(e) => updateItem(it.id, { price: e.target.value })}
                  />
                  <button
                    className="icon"
                    aria-label="Remove item"
                    onClick={() => removeItem(it.id)}
                  >
                    ✕
                  </button>
                </div>
                <div className="chips" role="group" aria-label="Shared by">
                  {people.map((p) => (
                    <button
                      key={p.id}
                      className="chip"
                      aria-pressed={it.sharedBy.includes(p.id)}
                      onClick={() => toggleShare(it.id, p.id)}
                    >
                      {p.name || "Unnamed"}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <div className="row" style={{ marginTop: 12 }}>
              <button onClick={addItem}>+ Add item</button>
            </div>
            <p className="hint">Tap names to choose who shared each item.</p>
            {result.unassigned > 0 && (
              <p className="warn">
                {money(result.unassigned)} in items isn&apos;t assigned to anyone and is left out.
              </p>
            )}
          </div>
        )}

        <div className="grid3" style={{ marginTop: 16 }}>
          <div>
            <label htmlFor="tax">Tax ($)</label>
            <input
              id="tax"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={tax}
              onChange={(e) => setTax(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="tip">Tip (%)</label>
            <input
              id="tip"
              type="number"
              inputMode="decimal"
              min="0"
              step="1"
              value={tipPct}
              onChange={(e) => setTipPct(e.target.value)}
            />
            <div className="tip-presets">
              {["15", "18", "20", "25"].map((t) => (
                <button key={t} onClick={() => setTipPct(t)}>
                  {t}%
                </button>
              ))}
            </div>
          </div>
          <div>
            <label>Tip amount</label>
            <input type="text" readOnly value={money(result.tipCents)} aria-label="Tip amount" />
          </div>
        </div>
      </section>

      <section className="card" aria-live="polite">
        <h2>Who owes what</h2>
        <div className="summary">
          <div>
            <span>Bill total</span>
            <strong>{money(result.total)}</strong>
          </div>
          <div>
            <span>People</span>
            <strong>{result.n}</strong>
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
            {result.rows.map((r) => (
              <tr key={r.id}>
                <td>{r.name || "Unnamed"}</td>
                <td>{money(r.sub)}</td>
                <td>{money(r.tax)}</td>
                <td>{money(r.tip)}</td>
                <td className="owe">{money(r.total)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Total</td>
              <td>{money(result.sub)}</td>
              <td>{money(result.taxCents)}</td>
              <td>{money(result.tipCents)}</td>
              <td>{money(result.total)}</td>
            </tr>
          </tfoot>
        </table>
        <p className="hint">
          Tax and tip are shared in proportion to what each person ordered. Any leftover pennies
          are handed out so the amounts add up to the exact total.
        </p>
        <div className="save-row">
          <div className="grow">
            <label htmlFor="split-title">Name this split (optional)</label>
            <input
              id="split-title"
              type="text"
              placeholder="e.g. Friday dinner"
              value={splitTitle}
              onChange={(e) => {
                setSplitTitle(e.target.value);
                if (save.kind !== "saving") setSave({ kind: "idle" });
              }}
            />
          </div>
          <button
            className="primary"
            onClick={saveSplit}
            disabled={result.total <= 0 || save.kind === "saving"}
          >
            {save.kind === "saving" ? "Saving…" : "Save"}
          </button>
          <button onClick={reset}>Clear bill</button>
        </div>
        {result.total <= 0 && <p className="hint">Enter an amount to save this split.</p>}
        {save.kind === "saved" && (
          <p className="ok" role="status">
            {save.message}
          </p>
        )}
        {save.kind === "error" && (
          <p className="warn" role="alert">
            {save.message}
          </p>
        )}
      </section>
    </main>
  );
}
