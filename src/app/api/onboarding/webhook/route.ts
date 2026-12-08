import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { provisionRestaurantAccount } from "@/lib/provision";

export async function POST(req: NextRequest) {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret) {
      return NextResponse.json({ error: "Webhook secret not configured" }, { status: 503 });
    }

    const rawBody = await req.text();
    const signature = req.headers.get("x-razorpay-signature");
    if (!signature) {
      return NextResponse.json({ error: "Missing signature" }, { status: 400 });
    }

    const expected = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("hex");

    if (expected !== signature) {
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
    }

    const event = JSON.parse(rawBody);
    if (event.event === "payment.captured" || event.event === "order.paid") {
      const payment = event.payload?.payment?.entity;
      const notes = payment?.notes || {};
      if (notes.planId && notes.ownerEmail && notes.restaurantName) {
        await provisionRestaurantAccount({
          planId: notes.planId,
          restaurantName: notes.restaurantName,
          ownerName: notes.ownerName || "Owner",
          ownerEmail: notes.ownerEmail,
          ownerPhone: notes.ownerPhone || "",
          razorpayOrderId: payment.order_id,
          razorpayPaymentId: payment.id,
        });
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Webhook error:", error);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
