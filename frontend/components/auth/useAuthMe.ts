"use client";

import { useAuth } from "@/components/auth/AuthContext";

export function useAuthMe() {
  const { loading, loggedIn, user, refreshAuth } = useAuth();
  return { loading, loggedIn, user, refreshAuth };
}
