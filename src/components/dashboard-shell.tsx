"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";

const navigation = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/products", label: "Products" },
  { href: "/dashboard/movements", label: "Stock movements" },
  { href: "/demos", label: "Technology demos" },
  { href: "/catalog", label: "Public catalog" }
];

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const router = useRouter();

  async function signOut() {
    setSignOutError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) {
        setSignOutError("Sign-out failed. Please try again.");
        return;
      }
    } catch {
      setSignOutError("Sign-out failed. Please try again.");
      return;
    }
    router.replace("/login");
    router.refresh();
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <div className="dashboard-shell">
      <button
        type="button"
        className="mobile-menu-toggle"
        aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={menuOpen}
        aria-controls="dashboard-navigation"
        onClick={() => setMenuOpen((open) => !open)}
      >
        {menuOpen ? "Close menu" : "Menu"}
      </button>
      <aside
        id="dashboard-navigation"
        className={`dashboard-sidebar${menuOpen ? " dashboard-sidebar--open" : ""}`}
        aria-label="Dashboard navigation"
      >
        <Link href="/" className="brand" onClick={closeMenu}>
          <span className="brand-mark" aria-hidden="true">SC</span>
          <span>StockControl</span>
        </Link>
        <nav className="dashboard-nav">
          {navigation.map((item) => (
            <Link href={item.href} key={item.href} onClick={closeMenu}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-actions">
          <ThemeToggle />
          <Button type="button" variant="ghost" onClick={signOut}>
            Sign out
          </Button>
          {signOutError && <p className="form-error" role="alert">{signOutError}</p>}
        </div>
      </aside>
      <div className="dashboard-main">{children}</div>
      {menuOpen && (
        <button
          type="button"
          className="mobile-menu-backdrop"
          aria-label="Close navigation menu"
          onClick={closeMenu}
        />
      )}
    </div>
  );
}
