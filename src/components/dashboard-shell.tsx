"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuthStore, type CurrentUser } from "@/store/auth-store";

const baseNavigation = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/products", label: "Products" },
  { href: "/dashboard/movements", label: "Stock movements" },
  { href: "/dashboard/assistant", label: "AI Assistant" },
  { href: "/demos", label: "Technology demos" },
  { href: "/catalog", label: "Public catalog" }
];

const adminNavigation = [{ href: "/dashboard/users", label: "Users & roles" }];

export function DashboardShell({
  children,
  initialUser
}: {
  children: React.ReactNode;
  initialUser: CurrentUser | null;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const router = useRouter();
  const { user, refreshUser, setUser } = useAuthStore();

  useEffect(() => {
    setUser(initialUser);
    void refreshUser();
  }, [initialUser, refreshUser, setUser]);

  const activeUser = user ?? initialUser;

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
    setUser(null);
    router.replace("/login");
    router.refresh();
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  const navigation =
    activeUser?.role === "ADMIN"
      ? [...baseNavigation, ...adminNavigation]
      : baseNavigation;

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
          <span className="brand-mark" aria-hidden="true">
            SC
          </span>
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
          {activeUser && (
            <div className="sidebar-user" aria-label="Active user">
              <p className="sidebar-user-name">{activeUser.name}</p>
              <p className="sidebar-user-email">{activeUser.email}</p>
              <Badge variant={activeUser.role === "ADMIN" ? "info" : "default"}>
                {activeUser.role}
              </Badge>
            </div>
          )}
          <ThemeToggle />
          <Button type="button" variant="ghost" onClick={signOut}>
            Sign out
          </Button>
          {signOutError && (
            <p className="form-error" role="alert">
              {signOutError}
            </p>
          )}
        </div>
      </aside>
      <div className="dashboard-main">
        <div className="dashboard-topbar">
          <div className="dashboard-topbar-user">
            <span className="dashboard-topbar-label">Signed in as</span>
            {activeUser ? (
              <>
                <span className="dashboard-topbar-name">{activeUser.name}</span>
                <span className="dashboard-topbar-email">{activeUser.email}</span>
              </>
            ) : (
              <span className="dashboard-topbar-email">Loading session…</span>
            )}
          </div>
          {activeUser && (
            <Badge variant={activeUser.role === "ADMIN" ? "info" : "default"}>
              {activeUser.role}
            </Badge>
          )}
        </div>
        {children}
      </div>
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
