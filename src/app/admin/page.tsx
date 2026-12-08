"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  ChefHat,
  LogOut,
  Plus,
  Settings,
  Store,
  Trash2,
  Users,
  UtensilsCrossed,
} from "lucide-react";

interface Category {
  id: string;
  name: string;
}

interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  price: number;
  vegType: string;
  gstPercent: number;
  variantsJson: string;
  available: boolean;
  category: { name: string };
}

interface DiningTable {
  id: string;
  name: string;
  area: string;
  capacity: number;
  status: string;
}

interface StaffUser {
  id: string;
  loginId: string;
  name: string;
  role: string;
  pinCode: string | null;
  active: boolean;
}

interface RestaurantInfo {
  code: string;
  name: string;
  address: string;
  gstin: string;
  fssai: string;
  receiptFooter: string;
  ownerPhone: string;
  subscriptionEndsAt: string;
}

interface RecentOrderRow {
  id: string;
  orderNumber: number;
  billNumber: string | null;
  orderType: string;
  status: string;
  totalAmount: number;
  paymentMode: string | null;
  createdAt: string;
  table?: { name: string } | null;
  items: { itemName: string; quantity: number }[];
}

type Tab = "menu" | "tables" | "staff" | "settings" | "reports";

export default function RestaurantAdminPage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("menu");
  const [restaurant, setRestaurant] = useState<RestaurantInfo | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [recentOrders, setRecentOrders] = useState<RecentOrderRow[]>([]);
  const [summary, setSummary] = useState<{
    todayRevenue: number;
    todayTax: number;
    paidOrdersCount: number;
    cancelledCount: number;
    byPaymentMode: Record<string, number>;
  } | null>(null);

  // Forms
  const [catName, setCatName] = useState("");
  const [itemCatId, setItemCatId] = useState("");
  const [itemName, setItemName] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [itemVegType, setItemVegType] = useState("VEG");
  const [itemGst, setItemGst] = useState("5");
  const [variantsText, setVariantsText] = useState("");

  const [tableName, setTableName] = useState("");
  const [tableArea, setTableArea] = useState("Main Hall");
  const [tableCap, setTableCap] = useState("4");

  const [staffName, setStaffName] = useState("");
  const [staffLoginId, setStaffLoginId] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffRole, setStaffRole] = useState("CASHIER");
  const [staffPin, setStaffPin] = useState("");

  const [msg, setMsg] = useState("");

  async function loadAll() {
    const meRes = await fetch("/api/auth/me");
    if (!meRes.ok) {
      router.push("/login");
      return;
    }
    const meData = await meRes.json();
    if (meData.user.role === "SUPER_ADMIN") {
      router.push("/super-admin");
      return;
    }
    if (meData.user.role !== "OWNER") {
      router.push("/pos");
      return;
    }

    const [settingsRes, menuRes, tablesRes, staffRes, ordersRes] = await Promise.all([
      fetch("/api/restaurant/settings"),
      fetch("/api/restaurant/menu"),
      fetch("/api/restaurant/tables"),
      fetch("/api/restaurant/staff"),
      fetch("/api/pos/orders"),
    ]);

    const [sData, mData, tData, stData, oData] = await Promise.all([
      settingsRes.json(),
      menuRes.json(),
      tablesRes.json(),
      staffRes.json(),
      ordersRes.json(),
    ]);

    setRestaurant(sData.restaurant);
    setCategories(mData.categories || []);
    setItems(mData.items || []);
    if (mData.categories?.length && !itemCatId) {
      setItemCatId(mData.categories[0].id);
    }
    setTables(tData.tables || []);
    setStaff(stData.staff || []);
    setSummary(oData.summary || null);
    setRecentOrders(oData.recentOrders || []);
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function addCategory(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/restaurant/menu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "category", name: catName }),
    });
    setCatName("");
    loadAll();
  }

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    const variants = variantsText
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const [name, p] = part.split(":");
        return { name: (name || "").trim(), price: Number(p) || 0 };
      })
      .filter((v) => v.name && v.price >= 0);

    await fetch("/api/restaurant/menu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "item",
        categoryId: itemCatId,
        name: itemName,
        price: Number(itemPrice),
        vegType: itemVegType,
        gstPercent: Number(itemGst),
        variants,
      }),
    });
    setItemName("");
    setItemPrice("");
    setVariantsText("");
    loadAll();
  }

  async function toggleItemAvailability(item: MenuItem) {
    await fetch("/api/restaurant/menu", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, available: !item.available }),
    });
    loadAll();
  }

  async function deleteItem(id: string) {
    await fetch(`/api/restaurant/menu?type=item&id=${id}`, { method: "DELETE" });
    loadAll();
  }

  async function addTable(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/restaurant/tables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: tableName,
        area: tableArea,
        capacity: Number(tableCap) || 4,
      }),
    });
    setTableName("");
    loadAll();
  }

  async function deleteTable(id: string) {
    await fetch(`/api/restaurant/tables?id=${id}`, { method: "DELETE" });
    loadAll();
  }

  async function addStaff(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/restaurant/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: staffName,
        loginId: staffLoginId,
        password: staffPassword,
        role: staffRole,
        pinCode: staffPin || undefined,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setMsg(d.error || "Could not create staff");
      return;
    }
    setStaffName("");
    setStaffLoginId("");
    setStaffPassword("");
    setStaffPin("");
    setMsg("Staff account created.");
    loadAll();
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!restaurant) return;
    await fetch("/api/restaurant/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(restaurant),
    });
    setMsg("Restaurant & receipt settings saved!");
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-600 text-white">
              <ChefHat className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                {restaurant?.name || "Restaurant Admin"}{" "}
                <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-mono text-slate-600">
                  {restaurant?.code}
                </span>
              </h1>
              <p className="text-xs text-slate-500">Customize your menu, tables, staff & GST receipts</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/pos"
              className="rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-700"
            >
              Open POS Billing →
            </Link>
            <button
              onClick={logout}
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          </div>
        </div>

        <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4">
          {[
            { id: "menu", label: "Menu Builder", icon: UtensilsCrossed },
            { id: "tables", label: "Tables & Areas", icon: Store },
            { id: "staff", label: "Staff Accounts", icon: Users },
            { id: "settings", label: "Receipt & GST", icon: Settings },
            { id: "reports", label: "Today Reports", icon: BarChart3 },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => {
                  setMsg("");
                  setTab(t.id as Tab);
                }}
                className={`flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap ${
                  active
                    ? "border-orange-600 text-orange-600"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {msg && (
          <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
            {msg}
          </div>
        )}

        {tab === "menu" && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-4">
              <form onSubmit={addCategory} className="rounded-xl border border-slate-200 bg-white p-4">
                <h2 className="mb-3 text-sm font-bold text-slate-900">1. Add Menu Category</h2>
                <div className="flex gap-2">
                  <input
                    required
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder="e.g. Chinese, Pizza, Combos"
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </form>

              <form onSubmit={addItem} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
                <h2 className="text-sm font-bold text-slate-900">2. Add Menu Dish / Item</h2>
                <select
                  required
                  value={itemCatId}
                  onChange={(e) => setItemCatId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <input
                  required
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="Item Name (e.g. Veg Manchurian)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    required
                    type="number"
                    min="0"
                    value={itemPrice}
                    onChange={(e) => setItemPrice(e.target.value)}
                    placeholder="Price ₹"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <select
                    value={itemVegType}
                    onChange={(e) => setItemVegType(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2 py-2 text-sm"
                  >
                    <option value="VEG">VEG</option>
                    <option value="NON_VEG">NON-VEG</option>
                    <option value="EGG">EGG</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    max="28"
                    value={itemGst}
                    onChange={(e) => setItemGst(e.target.value)}
                    placeholder="GST %"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-500">
                    Optional Variants (format: Half:140, Full:240)
                  </label>
                  <input
                    value={variantsText}
                    onChange={(e) => setVariantsText(e.target.value)}
                    placeholder="Half:140, Full:240"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-orange-600 py-2 text-xs font-semibold text-white hover:bg-orange-700"
                >
                  Add Item to Menu
                </button>
              </form>
            </div>

            <div className="lg:col-span-8">
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Item</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Price / Variants</th>
                      <th className="px-4 py-3">GST</th>
                      <th className="px-4 py-3">Stock</th>
                      <th className="px-4 py-3 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((item) => {
                      const variants = JSON.parse(item.variantsJson || "[]") as {
                        name: string;
                        price: number;
                      }[];
                      return (
                        <tr key={item.id}>
                          <td className="px-4 py-3">
                            <span
                              className={`mr-2 inline-block h-2.5 w-2.5 rounded-full ${
                                item.vegType === "VEG"
                                  ? "bg-emerald-600"
                                  : item.vegType === "EGG"
                                    ? "bg-amber-500"
                                    : "bg-red-600"
                              }`}
                            />
                            <span className="font-medium text-slate-900">{item.name}</span>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">{item.category.name}</td>
                          <td className="px-4 py-3 text-xs">
                            <div className="font-semibold">₹{item.price}</div>
                            {variants.length > 0 && (
                              <div className="text-slate-500">
                                {variants.map((v) => `${v.name}: ₹${v.price}`).join(", ")}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs">{item.gstPercent}%</td>
                          <td className="px-4 py-3">
                            <button
                              onClick={() => toggleItemAvailability(item)}
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                item.available
                                  ? "bg-emerald-100 text-emerald-700"
                                  : "bg-slate-200 text-slate-600"
                              }`}
                            >
                              {item.available ? "In Stock" : "Out"}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() => deleteItem(item.id)}
                              className="text-slate-400 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === "tables" && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={addTable}
              className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-4"
            >
              <h2 className="text-sm font-bold text-slate-900">Add Dining Table</h2>
              <input
                required
                value={tableName}
                onChange={(e) => setTableName(e.target.value)}
                placeholder="Table Name (e.g. T4, Garden-1)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                value={tableArea}
                onChange={(e) => setTableArea(e.target.value)}
                placeholder="Area (e.g. Main Hall, AC, Rooftop)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                min="1"
                value={tableCap}
                onChange={(e) => setTableCap(e.target.value)}
                placeholder="Seats"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-orange-600 py-2 text-xs font-semibold text-white"
              >
                Add Table
              </button>
            </form>

            <div className="grid gap-3 sm:grid-cols-3 lg:col-span-8">
              {tables.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4"
                >
                  <div>
                    <div className="font-bold text-slate-900">{t.name}</div>
                    <div className="text-xs text-slate-500">
                      {t.area} · {t.capacity} seats
                    </div>
                  </div>
                  <button onClick={() => deleteTable(t.id)} className="text-slate-400 hover:text-red-600">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "staff" && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={addStaff}
              className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-4"
            >
              <h2 className="text-sm font-bold text-slate-900">Create Staff Login</h2>
              <input
                required
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                placeholder="Staff Name"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                value={staffLoginId}
                onChange={(e) => setStaffLoginId(e.target.value)}
                placeholder="Login ID / Email"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                type="password"
                value={staffPassword}
                onChange={(e) => setStaffPassword(e.target.value)}
                placeholder="Password (6+ chars)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={staffRole}
                  onChange={(e) => setStaffRole(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2 py-2 text-sm"
                >
                  <option value="CASHIER">CASHIER</option>
                  <option value="WAITER">WAITER</option>
                  <option value="KITCHEN">KITCHEN</option>
                </select>
                <input
                  maxLength={4}
                  value={staffPin}
                  onChange={(e) => setStaffPin(e.target.value)}
                  placeholder="4-digit PIN"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-orange-600 py-2 text-xs font-semibold text-white"
              >
                Create Staff Account
              </button>
            </form>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-8">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Login ID</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">PIN</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {staff.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-3 font-medium">{s.name}</td>
                      <td className="px-4 py-3 font-mono text-xs">{s.loginId}</td>
                      <td className="px-4 py-3 text-xs font-semibold">{s.role}</td>
                      <td className="px-4 py-3 font-mono text-xs">{s.pinCode || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "settings" && restaurant && (
          <form
            onSubmit={saveSettings}
            className="max-w-xl space-y-4 rounded-xl border border-slate-200 bg-white p-6"
          >
            <h2 className="text-base font-bold text-slate-900">Restaurant & Thermal Receipt Details</h2>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Restaurant Name</label>
              <input
                required
                value={restaurant.name}
                onChange={(e) => setRestaurant({ ...restaurant, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Outlet Address</label>
              <input
                value={restaurant.address}
                onChange={(e) => setRestaurant({ ...restaurant, address: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">GSTIN</label>
                <input
                  value={restaurant.gstin}
                  onChange={(e) => setRestaurant({ ...restaurant, gstin: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">FSSAI No.</label>
                <input
                  value={restaurant.fssai}
                  onChange={(e) => setRestaurant({ ...restaurant, fssai: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Bill Footer Message</label>
              <input
                value={restaurant.receiptFooter}
                onChange={(e) => setRestaurant({ ...restaurant, receiptFooter: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-orange-600 px-5 py-2.5 text-xs font-semibold text-white"
            >
              Save Receipt Settings
            </button>
          </form>
        )}

        {tab === "reports" && summary && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Today&apos;s Revenue</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  ₹{summary.todayRevenue.toFixed(2)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">GST Collected Today</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  ₹{summary.todayTax.toFixed(2)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Paid Bills</p>
                <p className="mt-1 text-2xl font-bold text-emerald-600">{summary.paidOrdersCount}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Void / Cancelled</p>
                <p className="mt-1 text-2xl font-bold text-red-600">{summary.cancelledCount}</p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="mb-3 text-sm font-bold text-slate-900">Payment Mode Breakdown (Today)</h3>
              <div className="grid gap-3 sm:grid-cols-4">
                {Object.entries(summary.byPaymentMode).map(([mode, amt]) => (
                  <div key={mode} className="rounded-lg bg-slate-50 p-3">
                    <div className="text-xs text-slate-500">{mode}</div>
                    <div className="text-lg font-bold text-slate-900">₹{amt.toFixed(2)}</div>
                  </div>
                ))}
                {Object.keys(summary.byPaymentMode).length === 0 && (
                  <p className="text-xs text-slate-500">No settled bills yet today.</p>
                )}
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-5 py-3.5">
                <h3 className="text-sm font-bold text-slate-900">Today&apos;s Bills & Orders</h3>
              </div>
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Bill / Order</th>
                    <th className="px-4 py-3">Type / Table</th>
                    <th className="px-4 py-3">Items</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {recentOrders.map((ord) => (
                    <tr key={ord.id}>
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                        {ord.billNumber || `Order #${ord.orderNumber}`}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {ord.table?.name || ord.orderType}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {ord.items.map((it) => `${it.quantity}x ${it.itemName}`).join(", ")}
                      </td>
                      <td className="px-4 py-3 font-medium">{ord.paymentMode || "—"}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            ord.status === "PAID"
                              ? "bg-emerald-100 text-emerald-700"
                              : ord.status === "CANCELLED"
                                ? "bg-red-100 text-red-700"
                                : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {ord.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900">
                        ₹{ord.totalAmount.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
