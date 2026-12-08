"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { Check, ChefHat, CreditCard, Printer, ShieldCheck, Store } from "lucide-react";

interface Plan {
  id: string;
  code: string;
  name: string;
  priceInPaise: number;
  durationDays: number;
  description: string;
}

interface ProvisionedCredentials {
  restaurantCode: string;
  restaurantName: string;
  loginId: string;
  tempPassword: string | null;
  emailSent: boolean;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export default function HomePage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string>("");
  const [restaurantName, setRestaurantName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [credentials, setCredentials] = useState<ProvisionedCredentials | null>(null);

  useEffect(() => {
    fetch("/api/plans")
      .then((r) => r.json())
      .then((d) => {
        if (d.plans?.length) {
          setPlans(d.plans);
          setSelectedPlanId(d.plans[0].id);
        }
      })
      .catch(() => {});
  }, []);

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/onboarding/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: selectedPlanId,
          restaurantName,
          ownerName,
          ownerEmail,
          ownerPhone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to initiate payment");
        setLoading(false);
        return;
      }

      if (data.mode === "demo") {
        const verifyRes = await fetch("/api/onboarding/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "demo",
            planId: selectedPlanId,
            restaurantName,
            ownerName,
            ownerEmail,
            ownerPhone,
            razorpay_order_id: data.orderId,
            razorpay_payment_id: `demo_pay_${Date.now()}`,
          }),
        });
        const verifyData = await verifyRes.json();
        if (!verifyRes.ok) {
          setError(verifyData.error || "Account creation failed");
        } else {
          setCredentials(verifyData);
        }
        setLoading(false);
        return;
      }

      if (!window.Razorpay) {
        setError("Razorpay script failed to load. Please refresh and try again.");
        setLoading(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        name: "RestoPOS Cloud",
        description: data.planName,
        order_id: data.orderId,
        prefill: { name: ownerName, email: ownerEmail, contact: ownerPhone },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch("/api/onboarding/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              mode: "razorpay",
              planId: selectedPlanId,
              restaurantName,
              ownerName,
              ownerEmail,
              ownerPhone,
              ...response,
            }),
          });
          const verifyData = await verifyRes.json();
          if (!verifyRes.ok) {
            setError(verifyData.error || "Payment verification failed");
          } else {
            setCredentials(verifyData);
          }
          setLoading(false);
        },
        modal: {
          ondismiss: () => setLoading(false),
        },
      });
      rzp.open();
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-600 text-white">
              <ChefHat className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-900">RestoPOS Cloud</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Restaurant Login
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left Hero & Features */}
          <div className="space-y-6 lg:col-span-6">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-700">
              Built for Indian Restaurants, Cafes & Cloud Kitchens
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Your Own Restaurant POS, Menu Builder & KOT System in 60 Seconds
            </h1>
            <p className="text-base text-slate-600">
              Pay once, get your dedicated Restaurant ID & Password instantly, customize your menu,
              tables, GST slabs, and staff PINs, and start billing from any laptop or tablet.
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <Store className="mb-2 h-5 w-5 text-orange-600" />
                <h3 className="font-semibold text-slate-900">Self-Service Menu Builder</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Add categories, Veg/Non-Veg items, Half/Full variants, and GST rates anytime.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <Printer className="mb-2 h-5 w-5 text-orange-600" />
                <h3 className="font-semibold text-slate-900">58mm / 80mm KOT & Bill Print</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Instant kitchen tickets & GST thermal receipts for Dine-in, Takeaway & Delivery.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <CreditCard className="mb-2 h-5 w-5 text-orange-600" />
                <h3 className="font-semibold text-slate-900">Instant Auto-Onboarding</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Complete payment and receive your workspace credentials immediately.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <ShieldCheck className="mb-2 h-5 w-5 text-orange-600" />
                <h3 className="font-semibold text-slate-900">Isolated Restaurant Data</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Every restaurant gets its own private workspace, staff accounts, and reports.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <p className="font-semibold">Quick Demo Accounts (Seeded Locally):</p>
              <p className="mt-1">
                Restaurant Owner: <code className="font-mono">demo@spicegarden.in</code> /{" "}
                <code className="font-mono">Demo@123</code>
              </p>
              <p>
                Super Admin: <code className="font-mono">superadmin@restopos.local</code> /{" "}
                <code className="font-mono">Admin@123</code>
              </p>
            </div>
          </div>

          {/* Right Checkout / Provisioning Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-6">
            {credentials ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-emerald-700">
                  <Check className="h-6 w-6 rounded-full bg-emerald-100 p-1" />
                  <h2 className="text-xl font-bold">Your Restaurant POS is Ready!</h2>
                </div>
                <p className="text-sm text-slate-600">
                  Save these credentials.{" "}
                  {credentials.emailSent
                    ? "We have also emailed them to your registered email."
                    : "Use them below to log in immediately."}
                </p>
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                  <div>
                    <span className="text-slate-500">Restaurant:</span>{" "}
                    <strong className="text-slate-900">
                      {credentials.restaurantName} ({credentials.restaurantCode})
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Login ID:</span>{" "}
                    <code className="rounded bg-white px-2 py-0.5 font-mono font-semibold text-slate-900">
                      {credentials.loginId}
                    </code>
                  </div>
                  {credentials.tempPassword && (
                    <div>
                      <span className="text-slate-500">Password:</span>{" "}
                      <code className="rounded bg-white px-2 py-0.5 font-mono font-semibold text-orange-700">
                        {credentials.tempPassword}
                      </code>
                    </div>
                  )}
                </div>
                <div className="flex gap-3">
                  <Link
                    href="/login"
                    className="flex-1 rounded-xl bg-orange-600 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-orange-700"
                  >
                    Login & Customize Menu →
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCheckout} className="space-y-5">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Get Your Restaurant POS</h2>
                  <p className="text-xs text-slate-500">
                    Choose a plan and get your ID & password right after payment.
                  </p>
                </div>

                {/* Plan Selector */}
                <div className="grid gap-3 sm:grid-cols-2">
                  {plans.map((plan) => {
                    const selected = plan.id === selectedPlanId;
                    return (
                      <button
                        type="button"
                        key={plan.id}
                        onClick={() => setSelectedPlanId(plan.id)}
                        className={`rounded-xl border p-3.5 text-left transition ${
                          selected
                            ? "border-orange-600 bg-orange-50/70 ring-1 ring-orange-600"
                            : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-baseline justify-between">
                          <span className="text-sm font-semibold text-slate-900">{plan.name}</span>
                          <span className="text-base font-bold text-orange-600">
                            ₹{(plan.priceInPaise / 100).toLocaleString("en-IN")}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">{plan.description}</p>
                      </button>
                    );
                  })}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Restaurant / Cafe Name
                    </label>
                    <input
                      required
                      value={restaurantName}
                      onChange={(e) => setRestaurantName(e.target.value)}
                      placeholder="e.g. Royal Biryani House"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Owner Full Name
                    </label>
                    <input
                      required
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="e.g. Vivek Patil"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Owner Email (Used as Login ID)
                    </label>
                    <input
                      required
                      type="email"
                      value={ownerEmail}
                      onChange={(e) => setOwnerEmail(e.target.value)}
                      placeholder="owner@restaurant.com"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Mobile / WhatsApp Number
                    </label>
                    <input
                      required
                      value={ownerPhone}
                      onChange={(e) => setOwnerPhone(e.target.value)}
                      placeholder="9876543210"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
                    />
                  </div>
                </div>

                {error && (
                  <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading || !selectedPlanId}
                  className="w-full rounded-xl bg-orange-600 px-4 py-3 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
                >
                  {loading ? "Processing..." : "Pay & Generate Restaurant ID →"}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
