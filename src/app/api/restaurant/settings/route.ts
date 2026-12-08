import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth(["OWNER", "CASHIER", "WAITER", "KITCHEN"]);
  if ("error" in auth || !auth.restaurantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const restaurant = await prisma.restaurant.findUnique({
    where: { id: auth.restaurantId },
    include: { plan: true },
  });

  return NextResponse.json({ restaurant });
}

const settingsSchema = z.object({
  name: z.string().min(2),
  address: z.string().max(300).optional(),
  gstin: z.string().max(30).optional(),
  fssai: z.string().max(30).optional(),
  receiptFooter: z.string().max(200).optional(),
  ownerPhone: z.string().min(6).optional(),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(["OWNER"]);
  if ("error" in auth || !auth.restaurantId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid restaurant details" }, { status: 400 });
  }

  const updated = await prisma.restaurant.update({
    where: { id: auth.restaurantId },
    data: {
      name: parsed.data.name.trim(),
      address: parsed.data.address ?? "",
      gstin: parsed.data.gstin ?? "",
      fssai: parsed.data.fssai ?? "",
      receiptFooter: parsed.data.receiptFooter ?? "Thank you! Visit Again.",
      ...(parsed.data.ownerPhone ? { ownerPhone: parsed.data.ownerPhone.trim() } : {}),
    },
  });

  return NextResponse.json({ restaurant: updated });
}
