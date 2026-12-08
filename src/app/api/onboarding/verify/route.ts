import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { provisionRestaurantAccount } from "@/lib/provision";

const verifySchema = z.object({
  mode: z.enum(["razorpay", "demo"]),
  planId: z.string().min(1),
  restaurantName: z.string().min(2),
  ownerName: z.string().min(2),
  ownerEmail: z.string().email(),
  ownerPhone: z.string().min(8),
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid verification payload" }, { status: 400 });
    }

    const data = parsed.data;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (data.mode === "demo") {
      if (process.env.NODE_ENV === "production" || keySecret) {
        return NextResponse.json({ error: "Demo checkout is disabled" }, { status: 403 });
      }
    } else {
      if (!keySecret || !data.razorpay_signature) {
        return NextResponse.json({ error: "Missing Razorpay verification signature" }, { status: 400 });
      }
      const expectedSignature = crypto
        .createHmac("sha256", keySecret)
        .update(`${data.razorpay_order_id}|${data.razorpay_payment_id}`)
        .digest("hex");

      if (expectedSignature !== data.razorpay_signature) {
        return NextResponse.json({ error: "Payment signature verification failed" }, { status: 400 });
      }
    }

    const result = await provisionRestaurantAccount({
      planId: data.planId,
      restaurantName: data.restaurantName,
      ownerName: data.ownerName,
      ownerEmail: data.ownerEmail,
      ownerPhone: data.ownerPhone,
      razorpayOrderId: data.razorpay_order_id,
      razorpayPaymentId: data.razorpay_payment_id,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to verify payment";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
