import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** False until .env.local has the Supabase project URL and anon (public) key. */
export const supabaseConfigured = Boolean(url && anonKey);

// The anon key is meant to be public; Row Level Security protects the data.
export const supabase = createClient(
  url || "http://localhost:54321",
  anonKey || "missing-anon-key",
);

/** A saved split, as stored in the `splits` table. Amounts are in cents. */
export type SavedSplit = {
  id: string;
  created_at: string;
  title: string | null;
  mode: "even" | "items";
  subtotal_cents: number;
  tax_cents: number;
  tip_percent: number;
  tip_cents: number;
  total_cents: number;
  people: { name: string; food: number; tax: number; tip: number; total: number }[];
  items: { name: string; price: number; sharedBy: string[] }[] | null;
};

export const money = (cents: number) =>
  (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
