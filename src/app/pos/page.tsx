"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChefHat, LogOut, Minus, Plus, Printer, Search, Settings, X } from "lucide-react";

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
}

interface DiningTable {
  id: string;
  name: string;
  area: string;
  status: string;
}

interface OrderItem {
  id: string;
  itemName: string;
  variantName: string | null;
  unitPrice: number;
  quantity: number;
  gstPercent: number;
  kotNumber: number | null;
}

interface Order {
  id: string;
  orderNumber: number;
  billNumber: string | null;
  tableId: string | null;
  orderType: string;
  status: string;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  paymentMode: string | null;
  createdAt: string;
  table?: { name: string } | null;
  items: OrderItem[];
}

interface RestaurantInfo {
  name: string;
  code: string;
  address: string;
  gstin: string;
  fssai: string;
  receiptFooter: string;
}

interface DraftCartItem {
  menuItemId: string;
  itemName: string;
  variantName?: string;
  unitPrice: number;
  gstPercent: number;
  quantity: number;
}

type PrintDoc =
  | { kind: "KOT"; kotNumber: number; tableLabel: string; orderType: string; items: DraftCartItem[] }
  | { kind: "BILL"; order: Order };

export default function PosPage() {
  const router = useRouter();
  const [userRole, setUserRole] = useState("");
  const [restaurant, setRestaurant] = useState<RestaurantInfo | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [openOrders, setOpenOrders] = useState<Order[]>([]);

  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [orderType, setOrderType] = useState<"DINE_IN" | "TAKEAWAY" | "DELIVERY">("DINE_IN");
  const [selectedTableId, setSelectedTableId] = useState<string>("");
  const [cart, setCart] = useState<DraftCartItem[]>([]);
  const [discount, setDiscount] = useState<string>("0");
  const [paymentMode, setPaymentMode] = useState<"CASH" | "UPI" | "CARD" | "SPLIT">("UPI");
  const [variantPickerItem, setVariantPickerItem] = useState<MenuItem | null>(null);
  const [printDoc, setPrintDoc] = useState<PrintDoc | null>(null);
  const [busy, setBusy] = useState(false);

  async function loadPosData() {
    const meRes = await fetch("/api/auth/me");
    if (!meRes.ok) {
      router.push("/login");
      return;
    }
    const me = await meRes.json();
    setUserRole(me.user.role);

    const [settingsRes, menuRes, tablesRes, ordersRes] = await Promise.all([
      fetch("/api/restaurant/settings"),
      fetch("/api/restaurant/menu"),
      fetch("/api/restaurant/tables"),
      fetch("/api/pos/orders"),
    ]);

    const [sData, mData, tData, oData] = await Promise.all([
      settingsRes.json(),
      menuRes.json(),
      tablesRes.json(),
      ordersRes.json(),
    ]);

    setRestaurant(sData.restaurant);
    setCategories(mData.categories || []);
    setMenuItems((mData.items || []).filter((i: MenuItem) => i.available));
    setTables(tData.tables || []);
    setOpenOrders(oData.openOrders || []);

    if (tData.tables?.length && !selectedTableId) {
      setSelectedTableId(tData.tables[0].id);
    }
  }

  useEffect(() => {
    loadPosData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeOrder = useMemo(() => {
    if (orderType !== "DINE_IN" || !selectedTableId) return null;
    return openOrders.find((o) => o.tableId === selectedTableId) || null;
  }, [openOrders, orderType, selectedTableId]);

  const filteredItems = useMemo(() => {
    return menuItems.filter((item) => {
      const catOk = selectedCategory === "ALL" || item.categoryId === selectedCategory;
      const searchOk = item.name.toLowerCase().includes(search.trim().toLowerCase());
      return catOk && searchOk;
    });
  }, [menuItems, selectedCategory, search]);

  function handleItemClick(item: MenuItem) {
    let variants: { name: string; price: number }[] = [];
    try {
      variants = JSON.parse(item.variantsJson || "[]");
    } catch {
      variants = [];
    }

    if (variants.length > 0) {
      setVariantPickerItem(item);
      return;
    }
    addToCart(item, undefined, item.price);
  }

  function addToCart(item: MenuItem, variantName: string | undefined, unitPrice: number) {
    setCart((prev) => {
      const idx = prev.findIndex(
        (c) => c.menuItemId === item.id && (c.variantName || "") === (variantName || "")
      );
      if (idx >= 0) {
        return prev.map((c, i) => (i === idx ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [
        ...prev,
        {
          menuItemId: item.id,
          itemName: item.name,
          variantName,
          unitPrice,
          gstPercent: item.gstPercent,
          quantity: 1,
        },
      ];
    });
    setVariantPickerItem(null);
  }

  function updateCartQty(idx: number, delta: number) {
    setCart((prev) =>
      prev
        .map((c, i) => (i === idx ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  }

  function triggerPrint(doc: PrintDoc) {
    setPrintDoc(doc);
    setTimeout(() => {
      window.print();
    }, 120);
  }

  async function sendKot() {
    if (cart.length === 0) return;
    setBusy(true);
    const itemsToPrint = [...cart];
    const tableObj = tables.find((t) => t.id === selectedTableId);

    const res = await fetch("/api/pos/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: activeOrder?.id,
        tableId: orderType === "DINE_IN" ? selectedTableId : null,
        orderType,
        items: cart.map((c) => ({
          menuItemId: c.menuItemId,
          variantName: c.variantName,
          quantity: c.quantity,
        })),
      }),
    });

    const data = await res.json();
    setBusy(false);
    if (res.ok) {
      setCart([]);
      await loadPosData();
      triggerPrint({
        kind: "KOT",
        kotNumber: data.kotNumber,
        tableLabel: orderType === "DINE_IN" ? tableObj?.name || "Table" : orderType,
        orderType,
        items: itemsToPrint,
      });
    }
  }

  async function settleAndPrintBill() {
    setBusy(true);
    let orderToSettle = activeOrder;

    // If cashier hasn't sent a KOT yet (common for quick Takeaway), create order first
    if (!orderToSettle && cart.length > 0) {
      const createRes = await fetch("/api/pos/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableId: orderType === "DINE_IN" ? selectedTableId : null,
          orderType,
          items: cart.map((c) => ({
            menuItemId: c.menuItemId,
            variantName: c.variantName,
            quantity: c.quantity,
          })),
        }),
      });
      const createdData = await createRes.json();
      if (createRes.ok) {
        orderToSettle = createdData.order;
        setCart([]);
      }
    }

    if (!orderToSettle) {
      setBusy(false);
      return;
    }

    const settleRes = await fetch("/api/pos/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: orderToSettle.id,
        action: "SETTLE",
        paymentMode,
        discountAmount: Number(discount) || 0,
      }),
    });
    const settleData = await settleRes.json();
    setBusy(false);

    if (settleRes.ok) {
      setDiscount("0");
      await loadPosData();
      triggerPrint({ kind: "BILL", order: settleData.order });
    }
  }

  async function cancelOrder() {
    if (!activeOrder) return;
    await fetch("/api/pos/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: activeOrder.id, action: "CANCEL" }),
    });
    loadPosData();
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  const cartSubtotal = cart.reduce((s, c) => s + c.unitPrice * c.quantity, 0);
  const cartTax = cart.reduce((s, c) => s + (c.unitPrice * c.quantity * c.gstPercent) / 100, 0);
  const combinedSubtotal = (activeOrder?.subtotal || 0) + cartSubtotal;
  const combinedTax = (activeOrder?.taxAmount || 0) + cartTax;
  const grandTotal = Math.max(0, combinedSubtotal + combinedTax - (Number(discount) || 0));

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Main POS UI (hidden during thermal printing) */}
      <div className="no-print flex min-h-screen flex-col">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-600 text-white">
              <ChefHat className="h-4 w-4" />
            </div>
            <div>
              <span className="text-sm font-bold text-slate-900">
                {restaurant?.name || "RestoPOS"}
              </span>
              <span className="ml-2 rounded bg-orange-50 px-2 py-0.5 text-xs font-semibold text-orange-700">
                POS Terminal
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {userRole === "OWNER" && (
              <Link
                href="/admin"
                className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Settings className="h-3.5 w-3.5" /> Menu & Admin
              </Link>
            )}
            <button
              onClick={logout}
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          </div>
        </header>

        <div className="grid flex-1 lg:grid-cols-12">
          {/* Left: Tables + Menu */}
          <div className="flex flex-col gap-3 p-4 lg:col-span-8">
            {/* Order Type & Table Strip */}
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
              {(["DINE_IN", "TAKEAWAY", "DELIVERY"] as const).map((type) => (
                <button
                  key={type}
                  onClick={() => setOrderType(type)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                    orderType === type
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {type.replace("_", " ")}
                </button>
              ))}

              {orderType === "DINE_IN" && (
                <div className="ml-2 flex flex-wrap gap-1.5">
                  {tables.map((t) => {
                    const hasOrder = openOrders.some((o) => o.tableId === t.id);
                    const isSelected = selectedTableId === t.id;
                    return (
                      <button
                        key={t.id}
                        onClick={() => setSelectedTableId(t.id)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                          isSelected
                            ? "border-orange-600 bg-orange-600 text-white"
                            : hasOrder
                              ? "border-amber-300 bg-amber-100 text-amber-900"
                              : "border-emerald-200 bg-emerald-50 text-emerald-800"
                        }`}
                      >
                        {t.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Search & Categories */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search menu item..."
                  className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setSelectedCategory("ALL")}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                    selectedCategory === "ALL"
                      ? "bg-orange-600 text-white"
                      : "bg-white text-slate-700 border border-slate-200"
                  }`}
                >
                  All
                </button>
                {categories.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setSelectedCategory(c.id)}
                    className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                      selectedCategory === c.id
                        ? "bg-orange-600 text-white"
                        : "bg-white text-slate-700 border border-slate-200"
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Menu Grid */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {filteredItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleItemClick(item)}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-xs transition hover:border-orange-400 hover:shadow-sm active:scale-[0.98]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">{item.name}</span>
                    <span
                      className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                        item.vegType === "VEG"
                          ? "bg-emerald-600"
                          : item.vegType === "EGG"
                            ? "bg-amber-500"
                            : "bg-red-600"
                      }`}
                    />
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-sm font-bold text-orange-600">₹{item.price}</span>
                    <span className="text-[11px] text-slate-400">GST {item.gstPercent}%</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Right: Active Table Order + Cart + Checkout */}
          <div className="flex flex-col justify-between border-l border-slate-200 bg-white p-4 lg:col-span-4">
            <div className="space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    {orderType === "DINE_IN"
                      ? `Table: ${tables.find((t) => t.id === selectedTableId)?.name || "Select"}`
                      : orderType}
                  </h2>
                  {activeOrder && (
                    <p className="text-xs text-amber-700">Running Order #{activeOrder.orderNumber}</p>
                  )}
                </div>
                {activeOrder && (
                  <button
                    onClick={cancelOrder}
                    className="rounded border border-red-200 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    Void Order
                  </button>
                )}
              </div>

              {/* Already Sent to Kitchen */}
              {activeOrder && activeOrder.items.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold tracking-wide text-slate-400 uppercase">
                    Sent to Kitchen (KOT)
                  </p>
                  {activeOrder.items.map((oi) => (
                    <div
                      key={oi.id}
                      className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs"
                    >
                      <div>
                        <span className="font-medium text-slate-800">
                          {oi.itemName} {oi.variantName ? `(${oi.variantName})` : ""}
                        </span>
                        <span className="ml-2 text-slate-400">KOT #{oi.kotNumber}</span>
                      </div>
                      <span className="font-semibold">
                        {oi.quantity} × ₹{oi.unitPrice}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* New Cart Items */}
              <div className="space-y-2">
                <p className="text-[11px] font-bold tracking-wide text-slate-400 uppercase">
                  New Items ({cart.length})
                </p>
                {cart.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-400">
                    Tap dishes on the left to add to order
                  </p>
                ) : (
                  cart.map((c, idx) => (
                    <div
                      key={`${c.menuItemId}-${c.variantName || ""}`}
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-slate-900">
                          {c.itemName} {c.variantName ? `(${c.variantName})` : ""}
                        </div>
                        <div className="text-slate-500">₹{c.unitPrice} each</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => updateCartQty(idx, -1)}
                          className="rounded bg-slate-100 p-1 hover:bg-slate-200"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-4 text-center font-bold">{c.quantity}</span>
                        <button
                          onClick={() => updateCartQty(idx, 1)}
                          className="rounded bg-slate-100 p-1 hover:bg-slate-200"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Totals & Actions */}
            <div className="mt-4 space-y-3 border-t border-slate-200 pt-4">
              <div className="space-y-1 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>₹{combinedSubtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>GST</span>
                  <span>₹{combinedTax.toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>Discount (₹)</span>
                  <input
                    type="number"
                    min="0"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    className="w-20 rounded border border-slate-300 px-2 py-0.5 text-right text-xs"
                  />
                </div>
                <div className="flex justify-between pt-1 text-base font-bold text-slate-900">
                  <span>Grand Total</span>
                  <span>₹{grandTotal.toFixed(2)}</span>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {(["UPI", "CASH", "CARD", "SPLIT"] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setPaymentMode(mode)}
                    className={`rounded-lg py-1.5 text-xs font-bold ${
                      paymentMode === mode
                        ? "bg-slate-900 text-white"
                        : "border border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  disabled={busy || cart.length === 0}
                  onClick={sendKot}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-3 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-40"
                >
                  <Printer className="h-4 w-4" /> Send KOT
                </button>
                <button
                  disabled={busy || (!activeOrder && cart.length === 0)}
                  onClick={settleAndPrintBill}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-3 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-40"
                >
                  <Printer className="h-4 w-4" /> Settle & Print Bill
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Variant Picker Modal */}
        {variantPickerItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-lg">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-bold text-slate-900">Select Portion — {variantPickerItem.name}</h3>
                <button onClick={() => setVariantPickerItem(null)}>
                  <X className="h-4 w-4 text-slate-500" />
                </button>
              </div>
              <div className="space-y-2">
                {(
                  JSON.parse(variantPickerItem.variantsJson || "[]") as {
                    name: string;
                    price: number;
                  }[]
                ).map((v) => (
                  <button
                    key={v.name}
                    onClick={() => addToCart(variantPickerItem, v.name, v.price)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold hover:border-orange-500 hover:bg-orange-50"
                  >
                    <span>{v.name}</span>
                    <span className="text-orange-600">₹{v.price}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Hidden Thermal Print Receipt / KOT (80mm format) */}
      {printDoc && (
        <div className="thermal-print hidden">
          {printDoc.kind === "KOT" ? (
            <div>
              <div className="text-center font-bold">
                <div>KITCHEN ORDER TICKET</div>
                <div>KOT #{printDoc.kotNumber}</div>
              </div>
              <div className="my-2 border-t border-b border-dashed border-black py-1">
                <div>Type: {printDoc.orderType}</div>
                <div>Table: {printDoc.tableLabel}</div>
                <div>Time: {new Date().toLocaleTimeString("en-IN")}</div>
              </div>
              <table className="w-full">
                <thead>
                  <tr className="border-b border-black text-left">
                    <th>Item</th>
                    <th className="text-right">Qty</th>
                  </tr>
                </thead>
                <tbody>
                  {printDoc.items.map((it, idx) => (
                    <tr key={idx}>
                      <td>
                        {it.itemName} {it.variantName ? `(${it.variantName})` : ""}
                      </td>
                      <td className="text-right">{it.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div>
              <div className="text-center">
                <div className="text-base font-bold">{restaurant?.name}</div>
                {restaurant?.address && <div>{restaurant.address}</div>}
                {restaurant?.gstin && <div>GSTIN: {restaurant.gstin}</div>}
                {restaurant?.fssai && <div>FSSAI: {restaurant.fssai}</div>}
              </div>
              <div className="my-2 border-t border-b border-dashed border-black py-1">
                <div>Bill No: {printDoc.order.billNumber}</div>
                <div>
                  Table: {printDoc.order.table?.name || printDoc.order.orderType} | Mode:{" "}
                  {printDoc.order.paymentMode}
                </div>
                <div>Date: {new Date().toLocaleString("en-IN")}</div>
              </div>
              <table className="w-full">
                <thead>
                  <tr className="border-b border-black text-left">
                    <th>Item</th>
                    <th className="text-right">Qty</th>
                    <th className="text-right">Amt</th>
                  </tr>
                </thead>
                <tbody>
                  {printDoc.order.items.map((it) => (
                    <tr key={it.id}>
                      <td>
                        {it.itemName} {it.variantName ? `(${it.variantName})` : ""}
                      </td>
                      <td className="text-right">{it.quantity}</td>
                      <td className="text-right">{(it.unitPrice * it.quantity).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-2 border-t border-dashed border-black pt-1">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>{printDoc.order.subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>GST:</span>
                  <span>{printDoc.order.taxAmount.toFixed(2)}</span>
                </div>
                {printDoc.order.discountAmount > 0 && (
                  <div className="flex justify-between">
                    <span>Discount:</span>
                    <span>-{printDoc.order.discountAmount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold">
                  <span>TOTAL:</span>
                  <span>Rs. {printDoc.order.totalAmount.toFixed(2)}</span>
                </div>
              </div>
              <div className="mt-3 text-center">{restaurant?.receiptFooter}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
