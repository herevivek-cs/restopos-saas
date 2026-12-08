import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth(["SUPER_ADMIN"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const restaurants = await prisma.restaurant.findMany({
    include: {
      plan: true,
      _count: { select: { users: true, orders: true, menuItems: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ restaurants });
}

const updateSchema = z.object({
  restaurantId: z.string().min(1),
  subscriptionStatus: z.enum(["ACTIVE", "SUSPENDED", "EXPIRED"]).optional(),
  extendDays: z.number().int().min(1).max(730).optional(),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(["SUPER_ADMIN"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update request" }, { status: 400 });
  }

  const target = await prisma.restaurant.findUnique({
    where: { id: parsed.data.restaurantId },
  });
  if (!target) {
    return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
  }

  let nextEndDate = target.subscriptionEndsAt;
  if (parsed.data.extendDays) {
    const base = target.subscriptionEndsAt > new Date() ? target.subscriptionEndsAt : new Date();
    nextEndDate = new Date(base);
    nextEndDate.setDate(nextEndDate.getDate() + parsed.data.extendDays);
  }

  const updated = await prisma.restaurant.update({
    where: { id: target.id },
    data: {
      ...(parsed.data.subscriptionStatus ? { subscriptionStatus: parsed.data.subscriptionStatus } : {}),
      ...(parsed.data.extendDays ? { subscriptionEndsAt: nextEndDate, subscriptionStatus: "ACTIVE" } : {}),
    },
  });

  return NextResponse.json({ restaurant: updated });
}
