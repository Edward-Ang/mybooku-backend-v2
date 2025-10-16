"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

type UserRole = "admin" | "owner" | "staff" | "customer";

export default function RoleRedirect() {
  const router = useRouter();
  useEffect(() => {
    const userRaw = typeof window !== "undefined" ? localStorage.getItem("user") : null;
    if (!userRaw) {
      router.replace("/login");
      return;
    }
    try {
      const user = JSON.parse(userRaw) as { role: UserRole };
      const role = user.role;
      if (role === "admin") router.replace("/admin");
      else if (role === "owner" || role === "staff") router.replace("/dashboard");
      else router.replace("/customer");
    } catch {
      router.replace("/login");
    }
  }, [router]);

  return null;
}


