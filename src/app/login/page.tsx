"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuthStore, type CurrentUser } from "@/store/auth-store";

const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(12).max(72)
});
type LoginValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const { setUser } = useAuthStore();
  const [message, setMessage] = useState("");
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" }
  });

  async function submit(values: LoginValues) {
    setMessage("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values)
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const apiMessage =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "object" &&
          payload.error !== null &&
          "message" in payload.error &&
          typeof payload.error.message === "string"
            ? payload.error.message
            : "Sign-in failed.";
        setMessage(apiMessage);
        return;
      }

      const user =
        typeof payload === "object" &&
        payload !== null &&
        "data" in payload &&
        typeof payload.data === "object" &&
        payload.data !== null
          ? (payload.data as CurrentUser)
          : null;
      setUser(user);

      const nextPath = new URLSearchParams(window.location.search).get("next");
      router.replace(nextPath?.startsWith("/") ? nextPath : "/dashboard");
      router.refresh();
    } catch {
      setMessage("Sign-in could not reach the server. Please try again.");
    }
  }

  return (
    <main className="login-shell">
      <Card className="login-card">
        <Link href="/" className="brand login-brand">
          <span className="brand-mark" aria-hidden="true">SC</span>
          <span>StockControl</span>
        </Link>
        <h1>Sign in</h1>
        <p className="page-description">Use your team account to access inventory management.</p>
        <form className="form-grid" style={{ marginTop: 20 }} onSubmit={form.handleSubmit(submit)}>
          <Input label="Email address" type="email" autoComplete="username" {...form.register("email")} error={form.formState.errors.email?.message} />
          <Input label="Password" type="password" autoComplete="current-password" {...form.register("password")} error={form.formState.errors.password?.message} />
          {message && <p className="form-error" role="alert">{message}</p>}
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? "Signing in…" : "Sign in"}
          </Button>
        </form>
        <p className="login-help">
          Seed accounts are available after database migration and seeding. Configure
          the development-only passwords from the environment variables in the README.
        </p>
      </Card>
    </main>
  );
}
