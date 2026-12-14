"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useAuth } from "./AuthProvider";
import ThemeToggle from "./ThemeToggle";

export default function AppHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const { session } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const logOut = async () => {
    await supabase.auth.signOut();
    router.replace("/login");
  };

  return (
    <header>
      <div className="topbar">
        {session ? (
          <nav aria-label="Main">
            <Link href="/" aria-current={pathname === "/" ? "page" : undefined}>
              New split
            </Link>
            <Link href="/history" aria-current={pathname === "/history" ? "page" : undefined}>
              History
            </Link>
          </nav>
        ) : (
          <span />
        )}
        <div className="topbar-right">
          {session && (
            <>
              <span className="who" title={session.user.email}>
                {session.user.email}
              </span>
              <button onClick={logOut}>Log out</button>
            </>
          )}
          <ThemeToggle />
        </div>
      </div>
      <h1>{title}</h1>
      {subtitle && <p>{subtitle}</p>}
    </header>
  );
}
