import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth(["OWNER", "CASHIER", "WAITER", "KITCHEN"]);
  if ("error" in auth || !auth.restaurantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const tables = await prisma.diningTable.findMany({
    where: { restaurantId: auth.restaurantId },
    orderBy: [{ area: "asc" }, { name: "asc" }],
  });

  return NextResponse.json({ tables });
}

const createTableSchema = z.object({
  name: z.string().min(1),
  area: z.string().min(1).default("Main Hall"),
  capacity: z.number().int().min(1).max(30).default(4),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuth(["OWNER"]);
  if ("error" in auth || !auth.restaurantId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createTableSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid table payload" }, { status: 400 });
  }

  const table = await prisma.diningTable.create({
    data: {
      restaurantId: auth.restaurantId,
      name: parsed.data.name.trim(),
      area: parsed.data.area.trim(),
      capacity: parsed.data.capacity,
    },
  });

  return NextResponse.json({ table }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(["OWNER"]);
  if ("error" in auth || !auth.restaurantId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const id = new URL(req.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Table id required" }, { status: 400 });
  }

  await prisma.diningTable.deleteMany({
    where: { id, restaurantId: auth.restaurantId },
  });

  return NextResponse.json({ ok: true });
}
