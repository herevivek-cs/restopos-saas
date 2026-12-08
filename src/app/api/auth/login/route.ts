import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { AUTH_COOKIE, signSessionToken } from "@/lib/auth";

const loginSchema = z.object({
  loginId: z.string().min(1),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Login ID and password are required" }, { status: 400 });
    }

    const loginId = parsed.data.loginId.trim().toLowerCase();
    const user = await prisma.user.findUnique({
      where: { loginId },
      include: { restaurant: true },
    });

    if (!user || !user.active) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    if (user.role !== "SUPER_ADMIN") {
      if (!user.restaurant || user.restaurant.subscriptionStatus !== "ACTIVE") {
        return NextResponse.json(
          { error: "Your restaurant subscription is currently suspended." },
          { status: 403 }
        );
      }
      if (user.restaurant.subscriptionEndsAt < new Date()) {
        return NextResponse.json(
          { error: "Your subscription has expired. Please contact support to renew." },
          { status: 403 }
        );
      }
    }

    const token = await signSessionToken({
      userId: user.id,
      loginId: user.loginId,
      name: user.name,
      role: user.role,
      restaurantId: user.restaurantId,
    });

    const res = NextResponse.json({
      user: {
        id: user.id,
        loginId: user.loginId,
        name: user.name,
        role: user.role,
        mustChangePassword: user.mustChangePassword,
        restaurant: user.restaurant
          ? {
              id: user.restaurant.id,
              code: user.restaurant.code,
              name: user.restaurant.name,
            }
          : null,
      },
    });

    res.cookies.set(AUTH_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
