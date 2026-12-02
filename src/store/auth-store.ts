"use client";

import { create } from "zustand";
import type { SessionRole } from "@/lib/auth/session";

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  role: SessionRole;
}

interface AuthState {
  user: CurrentUser | null;
  setUser: (user: CurrentUser | null) => void;
  refreshUser: () => Promise<CurrentUser | null>;
}

export const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  setUser: (user) => set({ user }),
  refreshUser: async () => {
    try {
      const response = await fetch("/api/auth/me", { cache: "no-store" });
      if (!response.ok) {
        set({ user: null });
        return null;
      }

      const payload = (await response.json()) as { data?: CurrentUser };
      const user = payload.data ?? null;
      set({ user });
      return user;
    } catch {
      set({ user: null });
      return null;
    }
  }
}));
