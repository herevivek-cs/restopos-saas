"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChefHat } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loginId, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login failed");
        setLoading(false);
        return;
      }

      const role = data.user.role;
      if (role === "SUPER_ADMIN") {
        router.push("/super-admin");
      } else if (role === "OWNER") {
        router.push("/admin");
      } else {
        router.push("/pos");
      }
    } catch {
      setError("Network error");
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-600 text-white">
            <ChefHat className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">RestoPOS Login</h1>
            <p className="text-xs text-slate-500">Sign in with your Restaurant ID & Password</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Login ID / Email</label>
            <input
              required
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              placeholder="owner@restaurant.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-orange-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Password</label>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-orange-500 focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-orange-600 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="mt-5 border-t border-slate-200 pt-4">
          <p className="mb-2 text-center text-[11px] font-semibold text-slate-500 uppercase">
            Quick Demo Accounts (Click to Fill)
          </p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                setLoginId("demo@spicegarden.in");
                setPassword("Demo@123");
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-left hover:bg-orange-50"
            >
              <div className="font-semibold text-slate-800">Spice Garden (Owner)</div>
              <div className="text-[11px] text-slate-500">Menu + Reports + POS</div>
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginId("cashier@spicegarden.in");
                setPassword("Demo@123");
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-left hover:bg-orange-50"
            >
              <div className="font-semibold text-slate-800">Spice Garden (Cashier)</div>
              <div className="text-[11px] text-slate-500">POS Billing Screen Only</div>
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginId("owner@brewandcrust.in");
                setPassword("Demo@123");
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-left hover:bg-orange-50"
            >
              <div className="font-semibold text-slate-800">Brew & Crust (Owner)</div>
              <div className="text-[11px] text-slate-500">2nd Isolated Tenant</div>
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginId("superadmin@restopos.local");
                setPassword("Admin@123");
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-left hover:bg-orange-50"
            >
              <div className="font-semibold text-slate-800">Super Admin (You)</div>
              <div className="text-[11px] text-slate-500">Manage All Restaurants</div>
            </button>
          </div>
        </div>

        <div className="mt-4 text-center text-xs text-slate-500">
          Don&apos;t have a restaurant account yet?{" "}
          <Link href="/" className="font-semibold text-orange-600 hover:underline">
            Buy a Plan
          </Link>
        </div>
      </div>
    </div>
  );
}
