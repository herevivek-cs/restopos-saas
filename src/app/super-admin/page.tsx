"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChefHat, LogOut, RefreshCw } from "lucide-react";

interface RestaurantRow {
  id: string;
  code: string;
  name: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  subscriptionStatus: string;
  subscriptionEndsAt: string;
  plan?: { name: string } | null;
  _count: { users: number; orders: number; menuItems: number };
}

export default function SuperAdminPage() {
  const router = useRouter();
  const [restaurants, setRestaurants] = useState<RestaurantRow[]>([]);
  const [loading, setLoading] = useState(true);

  async function loadData() {
    setLoading(true);
    const res = await fetch("/api/super-admin/restaurants");
    if (res.status === 401 || res.status === 403) {
      router.push("/login");
      return;
    }
    const data = await res.json();
    setRestaurants(data.restaurants || []);
    setLoading(false);
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function updateRestaurant(restaurantId: string, payload: Record<string, unknown>) {
    await fetch("/api/super-admin/restaurants", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restaurantId, ...payload }),
    });
    loadData();
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
              <ChefHat className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">RestoPOS Super Admin</h1>
              <p className="text-xs text-slate-500">Manage all restaurant tenants & subscriptions</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={loadData}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
            <button
              onClick={logout}
              className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Total Restaurants</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{restaurants.length}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Active Subscriptions</p>
            <p className="mt-1 text-2xl font-bold text-emerald-600">
              {restaurants.filter((r) => r.subscriptionStatus === "ACTIVE").length}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Total Orders Across Platform</p>
            <p className="mt-1 text-2xl font-bold text-orange-600">
              {restaurants.reduce((s, r) => s + r._count.orders, 0)}
            </p>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3">Restaurant</th>
                <th className="px-4 py-3">Owner / Contact</th>
                <th className="px-4 py-3">Plan & Expiry</th>
                <th className="px-4 py-3">Usage</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Loading restaurants...
                  </td>
                </tr>
              ) : (
                restaurants.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{r.name}</div>
                      <div className="text-xs font-mono text-slate-500">{r.code}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-medium text-slate-800">{r.ownerName}</div>
                      <div className="text-slate-500">{r.ownerEmail}</div>
                      <div className="text-slate-500">{r.ownerPhone}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-medium">{r.plan?.name || "Custom"}</div>
                      <div className="text-slate-500">
                        Ends: {new Date(r.subscriptionEndsAt).toLocaleDateString("en-IN")}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {r._count.menuItems} items · {r._count.orders} orders · {r._count.users} users
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          r.subscriptionStatus === "ACTIVE"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {r.subscriptionStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          onClick={() => updateRestaurant(r.id, { extendDays: 30 })}
                          className="rounded border border-slate-200 px-2 py-1 text-xs hover:bg-slate-100"
                        >
                          +30d
                        </button>
                        <button
                          onClick={() =>
                            updateRestaurant(r.id, {
                              subscriptionStatus:
                                r.subscriptionStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
                            })
                          }
                          className="rounded border border-slate-200 px-2 py-1 text-xs hover:bg-slate-100"
                        >
                          {r.subscriptionStatus === "ACTIVE" ? "Suspend" : "Activate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
