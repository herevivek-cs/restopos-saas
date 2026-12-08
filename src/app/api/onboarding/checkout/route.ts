import { NextRequest, NextResponse } from "next/server";
import Razorpay from "razorpay";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const checkoutSchema = z.object({
  planId: z.string().min(1),
  restaurantName: z.string().min(2),
  ownerName: z.string().min(2),
  ownerEmail: z.string().email(),
  ownerPhone: z.string().min(8),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Please fill all restaurant and owner fields accurately." }, { status: 400 });
    }

    const email = parsed.data.ownerEmail.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { loginId: email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please log in instead." },
        { status: 409 }
      );
    }

    const plan = await prisma.plan.findUnique({ where: { id: parsed.data.planId } });
    if (!plan || !plan.active) {
      return NextResponse.json({ error: "Invalid plan selected." }, { status: 404 });
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json(
          { error: "Payment gateway is not configured on the server." },
          { status: 503 }
        );
      }
      // Local development simulated checkout so you can test auto-provisioning before adding Razorpay keys
      return NextResponse.json({
        mode: "demo",
        orderId: `demo_order_${Date.now()}`,
        amount: plan.priceInPaise,
        currency: "INR",
        planName: plan.name,
      });
    }

    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const order = await razorpay.orders.create({
      amount: plan.priceInPaise,
      currency: "INR",
      receipt: `rcpt_${Date.now()}`,
      notes: {
        planId: plan.id,
        restaurantName: parsed.data.restaurantName.trim(),
        ownerName: parsed.data.ownerName.trim(),
        ownerEmail: email,
        ownerPhone: parsed.data.ownerPhone.trim(),
      },
    });

    return NextResponse.json({
      mode: "razorpay",
      keyId,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      planName: plan.name,
    });
  } catch (error) {
    console.error("Checkout error:", error);
    return NextResponse.json({ error: "Failed to start checkout" }, { status: 500 });
  }
}
