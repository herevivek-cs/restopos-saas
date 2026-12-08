import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  return NextResponse.json({
    user: {
      id: auth.user.id,
      loginId: auth.user.loginId,
      name: auth.user.name,
      role: auth.user.role,
      mustChangePassword: auth.user.mustChangePassword,
      restaurant: auth.user.restaurant,
    },
  });
}

const changePwSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const parsed = changePwSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "New password must be at least 6 characters" }, { status: 400 });
  }

  const valid = await bcrypt.compare(parsed.data.currentPassword, auth.user.passwordHash);
  if (!valid) {
    return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 });
  }

  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
  await prisma.user.update({
    where: { id: auth.user.id },
    data: { passwordHash, mustChangePassword: false },
  });

  return NextResponse.json({ ok: true });
}
