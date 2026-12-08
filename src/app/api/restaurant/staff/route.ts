import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth(["OWNER"]);
  if ("error" in auth || !auth.restaurantId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const staff = await prisma.user.findMany({
    where: { restaurantId: auth.restaurantId },
    select: {
      id: true,
      loginId: true,
      name: true,
      role: true,
      pinCode: true,
      active: true,
      createdAt: true,
    },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({ staff });
}

const createStaffSchema = z.object({
  name: z.string().min(2),
  loginId: z.string().min(3),
  password: z.string().min(6),
  role: z.enum(["CASHIER", "WAITER", "KITCHEN"]),
  pinCode: z.string().length(4).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuth(["OWNER"]);
  if ("error" in auth || !auth.restaurantId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createStaffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Provide valid name, login ID, password (6+ chars), and role" }, { status: 400 });
  }

  const loginId = parsed.data.loginId.trim().toLowerCase();
  const exists = await prisma.user.findUnique({ where: { loginId } });
  if (exists) {
    return NextResponse.json({ error: "Login ID already in use" }, { status: 409 });
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const staff = await prisma.user.create({
    data: {
      restaurantId: auth.restaurantId,
      loginId,
      name: parsed.data.name.trim(),
      role: parsed.data.role,
      passwordHash,
      pinCode: parsed.data.pinCode || null,
    },
    select: {
      id: true,
      loginId: true,
      name: true,
      role: true,
      pinCode: true,
      active: true,
    },
  });

  return NextResponse.json({ staff }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(["OWNER"]);
  if ("error" in auth || !auth.restaurantId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const schema = z.object({ id: z.string().min(1), active: z.boolean() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  await prisma.user.updateMany({
    where: {
      id: parsed.data.id,
      restaurantId: auth.restaurantId,
      role: { not: "OWNER" },
    },
    data: { active: parsed.data.active },
  });

  return NextResponse.json({ ok: true });
}
