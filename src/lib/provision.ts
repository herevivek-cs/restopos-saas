import crypto from "crypto";
import bcrypt from "bcryptjs";
import nodemailer from "nodemailer";
import { prisma } from "./prisma";

interface ProvisionInput {
  restaurantName: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  planId: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
}

function generateTempPassword(): string {
  const num = crypto.randomInt(1000, 9999);
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const c1 = chars[crypto.randomInt(0, chars.length)];
  const c2 = chars[crypto.randomInt(0, chars.length)];
  return `Resto@${c1}${c2}${num}`;
}

async function sendWelcomeEmail(params: {
  to: string;
  ownerName: string;
  restaurantName: string;
  restaurantCode: string;
  loginId: string;
  tempPassword: string;
}) {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  if (!host || !user || !pass) {
    console.log("[RestoPOS Email Skipped - SMTP not configured]", {
      to: params.to,
      restaurantCode: params.restaurantCode,
      loginId: params.loginId,
      tempPassword: params.tempPassword,
    });
    return false;
  }

  const transporter = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT || 587) === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM || user,
    to: params.to,
    subject: `Welcome to RestoPOS — Your ${params.restaurantName} Login Credentials`,
    html: `
      <h2>Welcome to RestoPOS, ${params.ownerName}!</h2>
      <p>Your restaurant workspace <strong>${params.restaurantName}</strong> (${params.restaurantCode}) is live.</p>
      <p><strong>Login URL:</strong> <a href="${appUrl}/login">${appUrl}/login</a></p>
      <p><strong>Login ID:</strong> ${params.loginId}</p>
      <p><strong>Temporary Password:</strong> ${params.tempPassword}</p>
      <p>Please log in, change your password, and customize your menu, GST, and tables.</p>
    `,
  });

  return true;
}

/**
 * Idempotently creates a restaurant tenant, owner login, default categories, and starter tables
 * after successful payment verification.
 */
export async function provisionRestaurantAccount(input: ProvisionInput) {
  if (input.razorpayPaymentId) {
    const existingByPayment = await prisma.restaurant.findFirst({
      where: { razorpayPaymentId: input.razorpayPaymentId },
      include: { users: { where: { role: "OWNER" }, take: 1 } },
    });
    if (existingByPayment) {
      return {
        alreadyProvisioned: true,
        restaurantCode: existingByPayment.code,
        restaurantName: existingByPayment.name,
        loginId: existingByPayment.users[0]?.loginId || existingByPayment.ownerEmail,
        tempPassword: null,
        emailSent: false,
      };
    }
  }

  const normalizedEmail = input.ownerEmail.trim().toLowerCase();
  const existingUser = await prisma.user.findUnique({
    where: { loginId: normalizedEmail },
  });
  if (existingUser) {
    throw new Error("An account with this email already exists. Please log in or use a different email.");
  }

  const plan = await prisma.plan.findUnique({ where: { id: input.planId } });
  if (!plan) {
    throw new Error("Selected plan not found");
  }

  const tempPassword = generateTempPassword();
  const passwordHash = await bcrypt.hash(tempPassword, 10);
  const endsAt = new Date();
  endsAt.setDate(endsAt.getDate() + plan.durationDays);

  const count = await prisma.restaurant.count();
  const restaurantCode = `RST-${1001 + count + crypto.randomInt(1, 90)}`;

  const created = await prisma.$transaction(async (tx) => {
    const restaurant = await tx.restaurant.create({
      data: {
        code: restaurantCode,
        name: input.restaurantName.trim(),
        ownerName: input.ownerName.trim(),
        ownerEmail: normalizedEmail,
        ownerPhone: input.ownerPhone.trim(),
        planId: plan.id,
        subscriptionStatus: "ACTIVE",
        subscriptionEndsAt: endsAt,
        razorpayOrderId: input.razorpayOrderId || null,
        razorpayPaymentId: input.razorpayPaymentId || null,
      },
    });

    await tx.user.create({
      data: {
        restaurantId: restaurant.id,
        loginId: normalizedEmail,
        name: input.ownerName.trim(),
        role: "OWNER",
        passwordHash,
        pinCode: "1111",
        mustChangePassword: true,
      },
    });

    await tx.category.createMany({
      data: [
        { restaurantId: restaurant.id, name: "Starters", sortOrder: 1 },
        { restaurantId: restaurant.id, name: "Main Course", sortOrder: 2 },
        { restaurantId: restaurant.id, name: "Beverages", sortOrder: 3 },
      ],
    });

    await tx.diningTable.createMany({
      data: [
        { restaurantId: restaurant.id, name: "T1", area: "Main Hall", capacity: 4 },
        { restaurantId: restaurant.id, name: "T2", area: "Main Hall", capacity: 4 },
        { restaurantId: restaurant.id, name: "T3", area: "Main Hall", capacity: 4 },
        { restaurantId: restaurant.id, name: "T4", area: "Main Hall", capacity: 2 },
      ],
    });

    return restaurant;
  });

  const emailSent = await sendWelcomeEmail({
    to: normalizedEmail,
    ownerName: input.ownerName,
    restaurantName: created.name,
    restaurantCode: created.code,
    loginId: normalizedEmail,
    tempPassword,
  }).catch((err) => {
    console.error("Failed to send welcome email:", err);
    return false;
  });

  return {
    alreadyProvisioned: false,
    restaurantCode: created.code,
    restaurantName: created.name,
    loginId: normalizedEmail,
    tempPassword,
    emailSent,
  };
}
