import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth(["OWNER", "CASHIER", "WAITER", "KITCHEN"]);
  if ("error" in auth || !auth.restaurantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [categories, items] = await Promise.all([
    prisma.category.findMany({
      where: { restaurantId: auth.restaurantId },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.menuItem.findMany({
      where: { restaurantId: auth.restaurantId },
      include: { category: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return NextResponse.json({ categories, items });
}

const createSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("category"),
    name: z.string().min(1),
    sortOrder: z.number().int().optional(),
  }),
  z.object({
    type: z.literal("item"),
    categoryId: z.string().min(1),
    name: z.string().min(1),
    price: z.number().nonnegative(),
    vegType: z.enum(["VEG", "NON_VEG", "EGG"]).default("VEG"),
    gstPercent: z.number().min(0).max(28).default(5),
    variants: z.array(z.object({ name: z.string().min(1), price: z.number().nonnegative() })).optional(),
  }),
]);

export async function POST(req: NextRequest) {
  const auth = await requireAuth(["OWNER"]);
  if ("error" in auth || !auth.restaurantId) {
    return NextResponse.json({ error: "Only restaurant owner can edit menu" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid menu payload" }, { status: 400 });
  }

  if (parsed.data.type === "category") {
    const category = await prisma.category.create({
      data: {
        restaurantId: auth.restaurantId,
        name: parsed.data.name.trim(),
        sortOrder: parsed.data.sortOrder ?? 0,
      },
    });
    return NextResponse.json({ category }, { status: 201 });
  }

  const category = await prisma.category.findFirst({
    where: { id: parsed.data.categoryId, restaurantId: auth.restaurantId },
  });
  if (!category) {
    return NextResponse.json({ error: "Category not found" }, { status: 404 });
  }

  const item = await prisma.menuItem.create({
    data: {
      restaurantId: auth.restaurantId,
      categoryId: category.id,
      name: parsed.data.name.trim(),
      price: parsed.data.price,
      vegType: parsed.data.vegType,
      gstPercent: parsed.data.gstPercent,
      variantsJson: JSON.stringify(parsed.data.variants ?? []),
    },
  });

  return NextResponse.json({ item }, { status: 201 });
}

const patchItemSchema = z.object({
  id: z.string().min(1),
  available: z.boolean().optional(),
  price: z.number().nonnegative().optional(),
  name: z.string().min(1).optional(),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(["OWNER", "CASHIER"]);
  if ("error" in auth || !auth.restaurantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = patchItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid item update" }, { status: 400 });
  }

  const existing = await prisma.menuItem.findFirst({
    where: { id: parsed.data.id, restaurantId: auth.restaurantId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
  }

  const updated = await prisma.menuItem.update({
    where: { id: existing.id },
    data: {
      ...(typeof parsed.data.available === "boolean" ? { available: parsed.data.available } : {}),
      ...(typeof parsed.data.price === "number" ? { price: parsed.data.price } : {}),
      ...(parsed.data.name ? { name: parsed.data.name.trim() } : {}),
    },
  });

  return NextResponse.json({ item: updated });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(["OWNER"]);
  if ("error" in auth || !auth.restaurantId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type");
  const id = searchParams.get("id");
  if (!id || (type !== "category" && type !== "item")) {
    return NextResponse.json({ error: "Missing id or type" }, { status: 400 });
  }

  if (type === "category") {
    await prisma.category.deleteMany({
      where: { id, restaurantId: auth.restaurantId },
    });
  } else {
    await prisma.menuItem.deleteMany({
      where: { id, restaurantId: auth.restaurantId },
    });
  }

  return NextResponse.json({ ok: true });
}
