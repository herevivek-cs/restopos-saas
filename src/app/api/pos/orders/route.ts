import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth(["OWNER", "CASHIER", "WAITER", "KITCHEN"]);
  if ("error" in auth || !auth.restaurantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [openOrders, recentOrders] = await Promise.all([
    prisma.order.findMany({
      where: { restaurantId: auth.restaurantId, status: { in: ["OPEN", "BILLED"] } },
      include: { items: true, table: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.order.findMany({
      where: { restaurantId: auth.restaurantId, createdAt: { gte: startOfDay } },
      include: { items: true, table: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  const paidToday = recentOrders.filter((o) => o.status === "PAID");
  const summary = {
    todayRevenue: paidToday.reduce((sum, o) => sum + o.totalAmount, 0),
    todayTax: paidToday.reduce((sum, o) => sum + o.taxAmount, 0),
    paidOrdersCount: paidToday.length,
    cancelledCount: recentOrders.filter((o) => o.status === "CANCELLED").length,
    byPaymentMode: paidToday.reduce<Record<string, number>>((acc, o) => {
      const mode = o.paymentMode || "CASH";
      acc[mode] = (acc[mode] || 0) + o.totalAmount;
      return acc;
    }, {}),
  };

  return NextResponse.json({ openOrders, recentOrders, summary });
}

const createKotSchema = z.object({
  orderId: z.string().optional(),
  tableId: z.string().nullable().optional(),
  orderType: z.enum(["DINE_IN", "TAKEAWAY", "DELIVERY"]).default("DINE_IN"),
  customerName: z.string().optional(),
  customerPhone: z.string().optional(),
  items: z
    .array(
      z.object({
        menuItemId: z.string().min(1),
        variantName: z.string().optional(),
        quantity: z.number().int().min(1).max(100),
        notes: z.string().optional(),
      })
    )
    .min(1),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuth(["OWNER", "CASHIER", "WAITER"]);
  if ("error" in auth || !auth.restaurantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = createKotSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Add at least one valid menu item" }, { status: 400 });
  }

  const restaurantId = auth.restaurantId;
  const menuItemIds = parsed.data.items.map((i) => i.menuItemId);
  const dbItems = await prisma.menuItem.findMany({
    where: { id: { in: menuItemIds }, restaurantId },
  });
  const itemMap = new Map(dbItems.map((m) => [m.id, m]));

  for (const reqItem of parsed.data.items) {
    if (!itemMap.has(reqItem.menuItemId)) {
      return NextResponse.json({ error: "Invalid menu item selected" }, { status: 400 });
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    const restaurant = await tx.restaurant.update({
      where: { id: restaurantId },
      data: { kotCounter: { increment: 1 } },
    });

    const kotNumber = restaurant.kotCounter;
    let orderId = parsed.data.orderId;

    if (orderId) {
      const existingOrder = await tx.order.findFirst({
        where: { id: orderId, restaurantId, status: { in: ["OPEN", "BILLED"] } },
      });
      if (!existingOrder) {
        throw new Error("Open order not found");
      }
    } else {
      const todayCount = await tx.order.count({ where: { restaurantId } });
      const created = await tx.order.create({
        data: {
          restaurantId,
          orderNumber: todayCount + 1,
          tableId: parsed.data.orderType === "DINE_IN" ? parsed.data.tableId || null : null,
          orderType: parsed.data.orderType,
          customerName: parsed.data.customerName || null,
          customerPhone: parsed.data.customerPhone || null,
          createdById: auth.user.id,
        },
      });
      orderId = created.id;

      if (parsed.data.orderType === "DINE_IN" && parsed.data.tableId) {
        await tx.diningTable.updateMany({
          where: { id: parsed.data.tableId, restaurantId },
          data: { status: "OCCUPIED" },
        });
      }
    }

    const newOrderItems = parsed.data.items.map((reqItem) => {
      const dbItem = itemMap.get(reqItem.menuItemId)!;
      let unitPrice = dbItem.price;
      if (reqItem.variantName) {
        try {
          const variants = JSON.parse(dbItem.variantsJson || "[]") as { name: string; price: number }[];
          const matched = variants.find((v) => v.name === reqItem.variantName);
          if (matched) unitPrice = matched.price;
        } catch {
          // fallback to base price
        }
      }
      return {
        orderId: orderId!,
        menuItemId: dbItem.id,
        itemName: dbItem.name,
        variantName: reqItem.variantName || null,
        unitPrice,
        quantity: reqItem.quantity,
        gstPercent: dbItem.gstPercent,
        notes: reqItem.notes || null,
        kotNumber,
        sentToKitchen: true,
      };
    });

    await tx.orderItem.createMany({ data: newOrderItems });

    const allItems = await tx.orderItem.findMany({ where: { orderId: orderId! } });
    const subtotal = allItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
    const taxAmount = allItems.reduce(
      (sum, i) => sum + (i.unitPrice * i.quantity * i.gstPercent) / 100,
      0
    );
    const totalAmount = Math.round((subtotal + taxAmount) * 100) / 100;

    const updatedOrder = await tx.order.update({
      where: { id: orderId! },
      data: {
        subtotal: Math.round(subtotal * 100) / 100,
        taxAmount: Math.round(taxAmount * 100) / 100,
        totalAmount,
      },
      include: { items: true, table: true },
    });

    return { order: updatedOrder, kotNumber, kotItems: newOrderItems };
  });

  return NextResponse.json(result, { status: 201 });
}

const settleSchema = z.object({
  orderId: z.string().min(1),
  action: z.enum(["SETTLE", "CANCEL"]),
  paymentMode: z.enum(["CASH", "UPI", "CARD", "SPLIT"]).optional(),
  discountAmount: z.number().min(0).optional(),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(["OWNER", "CASHIER"]);
  if ("error" in auth || !auth.restaurantId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = settleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid order settlement payload" }, { status: 400 });
  }

  const restaurantId = auth.restaurantId;
  const order = await prisma.order.findFirst({
    where: { id: parsed.data.orderId, restaurantId },
  });
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (parsed.data.action === "CANCEL") {
      const cancelled = await tx.order.update({
        where: { id: order.id },
        data: { status: "CANCELLED", closedAt: new Date() },
        include: { items: true, table: true },
      });
      if (order.tableId) {
        await tx.diningTable.updateMany({
          where: { id: order.tableId, restaurantId },
          data: { status: "AVAILABLE" },
        });
      }
      return cancelled;
    }

    const restaurant = await tx.restaurant.update({
      where: { id: restaurantId },
      data: { billCounter: { increment: 1 } },
    });
    const billNumber = `${restaurant.code}-${String(restaurant.billCounter).padStart(4, "0")}`;
    const discount = Math.min(parsed.data.discountAmount ?? 0, order.subtotal + order.taxAmount);
    const finalTotal = Math.max(0, Math.round((order.subtotal + order.taxAmount - discount) * 100) / 100);

    const paid = await tx.order.update({
      where: { id: order.id },
      data: {
        status: "PAID",
        billNumber,
        discountAmount: discount,
        totalAmount: finalTotal,
        paymentMode: parsed.data.paymentMode || "CASH",
        closedAt: new Date(),
      },
      include: { items: true, table: true },
    });

    if (order.tableId) {
      await tx.diningTable.updateMany({
        where: { id: order.tableId, restaurantId },
        data: { status: "AVAILABLE" },
      });
    }

    return paid;
  });

  return NextResponse.json({ order: updated });
}
