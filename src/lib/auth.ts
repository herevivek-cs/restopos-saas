import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

export const AUTH_COOKIE = "restopos_token";

export interface SessionPayload {
  userId: string;
  loginId: string;
  name: string;
  role: string;
  restaurantId: string | null;
}

function getSecretKey() {
  const secret = process.env.AUTH_SECRET || "dev-change-this-secret-in-production-32chars";
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return {
      userId: String(payload.userId),
      loginId: String(payload.loginId),
      name: String(payload.name),
      role: String(payload.role),
      restaurantId: payload.restaurantId ? String(payload.restaurantId) : null,
    };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function requireAuth(allowedRoles?: string[]) {
  const session = await getSession();
  if (!session) {
    return { error: "Unauthorized", status: 401 as const };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    include: { restaurant: true },
  });

  if (!user || !user.active) {
    return { error: "Account inactive or not found", status: 401 as const };
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return { error: "Forbidden", status: 403 as const };
  }

  if (user.role !== "SUPER_ADMIN") {
    if (!user.restaurant) {
      return { error: "Restaurant workspace missing", status: 403 as const };
    }
    if (user.restaurant.subscriptionStatus !== "ACTIVE") {
      return { error: "Restaurant subscription is suspended", status: 403 as const };
    }
    if (user.restaurant.subscriptionEndsAt < new Date()) {
      return { error: "Restaurant subscription expired. Please renew.", status: 403 as const };
    }
  }

  return { user, restaurantId: user.restaurantId, status: 200 as const };
}
