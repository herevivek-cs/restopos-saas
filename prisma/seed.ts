import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  // 1. Seed Plans
  const monthlyPlan = await prisma.plan.upsert({
    where: { code: "monthly" },
    update: {},
    create: {
      code: "monthly",
      name: "Starter Monthly",
      priceInPaise: 79900,
      durationDays: 30,
      description: "Cloud POS, Unlimited Menu & Tables, KOT & GST Billing (1 Outlet)",
    },
  });

  const yearlyPlan = await prisma.plan.upsert({
    where: { code: "yearly" },
    update: {},
    create: {
      code: "yearly",
      name: "Growth Yearly",
      priceInPaise: 799900,
      durationDays: 365,
      description: "Everything in Starter + Priority Setup Support (Save 2 Months)",
    },
  });

  // 2. Seed Super Admin
  const superAdminHash = await bcrypt.hash("Admin@123", 10);
  await prisma.user.upsert({
    where: { loginId: "superadmin@restopos.local" },
    update: {},
    create: {
      loginId: "superadmin@restopos.local",
      name: "Platform Super Admin",
      role: "SUPER_ADMIN",
      passwordHash: superAdminHash,
    },
  });

  const demoPassHash = await bcrypt.hash("Demo@123", 10);

  // 3. Seed Restaurant #1: Spice Garden Cafe (Rich full demo)
  const existingSpice = await prisma.restaurant.findUnique({ where: { code: "RST-1001" } });
  if (!existingSpice) {
    const endsAt = new Date();
    endsAt.setDate(endsAt.getDate() + 365);

    const spice = await prisma.restaurant.create({
      data: {
        code: "RST-1001",
        name: "Spice Garden Cafe",
        ownerName: "Rahul Sharma",
        ownerEmail: "demo@spicegarden.in",
        ownerPhone: "9876543210",
        address: "MG Road, Camp, Pune 411001",
        gstin: "27AABCU9603R1ZM",
        fssai: "11523000001234",
        receiptFooter: "Thank you for dining at Spice Garden! Visit Again.",
        planId: yearlyPlan.id,
        subscriptionStatus: "ACTIVE",
        subscriptionEndsAt: endsAt,
        billCounter: 5,
        kotCounter: 14,
      },
    });

    const ownerUser = await prisma.user.create({
      data: {
        restaurantId: spice.id,
        loginId: "demo@spicegarden.in",
        name: "Rahul Sharma (Owner)",
        role: "OWNER",
        passwordHash: demoPassHash,
        pinCode: "1111",
      },
    });

    await prisma.user.createMany({
      data: [
        {
          restaurantId: spice.id,
          loginId: "cashier@spicegarden.in",
          name: "Amit Cashier",
          role: "CASHIER",
          passwordHash: demoPassHash,
          pinCode: "2222",
        },
        {
          restaurantId: spice.id,
          loginId: "waiter@spicegarden.in",
          name: "Suresh Captain",
          role: "WAITER",
          passwordHash: demoPassHash,
          pinCode: "3333",
        },
        {
          restaurantId: spice.id,
          loginId: "kitchen@spicegarden.in",
          name: "Chef Vikram",
          role: "KITCHEN",
          passwordHash: demoPassHash,
          pinCode: "4444",
        },
      ],
    });

    const starters = await prisma.category.create({
      data: { restaurantId: spice.id, name: "Starters", sortOrder: 1 },
    });
    const mains = await prisma.category.create({
      data: { restaurantId: spice.id, name: "Main Course", sortOrder: 2 },
    });
    const breads = await prisma.category.create({
      data: { restaurantId: spice.id, name: "Breads & Rice", sortOrder: 3 },
    });
    const beverages = await prisma.category.create({
      data: { restaurantId: spice.id, name: "Beverages", sortOrder: 4 },
    });
    const desserts = await prisma.category.create({
      data: { restaurantId: spice.id, name: "Desserts", sortOrder: 5 },
    });

    const paneerTikka = await prisma.menuItem.create({
      data: {
        restaurantId: spice.id,
        categoryId: starters.id,
        name: "Paneer Tikka",
        price: 240,
        vegType: "VEG",
        gstPercent: 5,
        variantsJson: JSON.stringify([
          { name: "Half (4 pcs)", price: 140 },
          { name: "Full (8 pcs)", price: 240 },
        ]),
      },
    });
    const chicken65 = await prisma.menuItem.create({
      data: {
        restaurantId: spice.id,
        categoryId: starters.id,
        name: "Chicken 65",
        price: 260,
        vegType: "NON_VEG",
        gstPercent: 5,
      },
    });
    const springRoll = await prisma.menuItem.create({
      data: {
        restaurantId: spice.id,
        categoryId: starters.id,
        name: "Veg Crispy Spring Roll",
        price: 160,
        vegType: "VEG",
        gstPercent: 5,
      },
    });
    const butterChicken = await prisma.menuItem.create({
      data: {
        restaurantId: spice.id,
        categoryId: mains.id,
        name: "Butter Chicken",
        price: 340,
        vegType: "NON_VEG",
        gstPercent: 5,
        variantsJson: JSON.stringify([
          { name: "Half", price: 210 },
          { name: "Full", price: 340 },
        ]),
      },
    });
    const dalMakhani = await prisma.menuItem.create({
      data: {
        restaurantId: spice.id,
        categoryId: mains.id,
        name: "Dal Makhani",
        price: 220,
        vegType: "VEG",
        gstPercent: 5,
      },
    });
    const paneerButter = await prisma.menuItem.create({
      data: {
        restaurantId: spice.id,
        categoryId: mains.id,
        name: "Paneer Butter Masala",
        price: 270,
        vegType: "VEG",
        gstPercent: 5,
      },
    });
    const butterNaan = await prisma.menuItem.create({
      data: {
        restaurantId: spice.id,
        categoryId: breads.id,
        name: "Butter Naan",
        price: 55,
        vegType: "VEG",
        gstPercent: 5,
      },
    });
    const jeeraRice = await prisma.menuItem.create({
      data: {
        restaurantId: spice.id,
        categoryId: breads.id,
        name: "Jeera Rice",
        price: 150,
        vegType: "VEG",
        gstPercent: 5,
        variantsJson: JSON.stringify([
          { name: "Half", price: 95 },
          { name: "Full", price: 150 },
        ]),
      },
    });
    const chickenBiryani = await prisma.menuItem.create({
      data: {
        restaurantId: spice.id,
        categoryId: breads.id,
        name: "Hyderabadi Chicken Biryani",
        price: 310,
        vegType: "NON_VEG",
        gstPercent: 5,
      },
    });
    const coldCoffee = await prisma.menuItem.create({
      data: {
        restaurantId: spice.id,
        categoryId: beverages.id,
        name: "Cold Coffee",
        price: 120,
        vegType: "VEG",
        gstPercent: 5,
      },
    });
    const masalaChaas = await prisma.menuItem.create({
      data: {
        restaurantId: spice.id,
        categoryId: beverages.id,
        name: "Masala Chaas",
        price: 60,
        vegType: "VEG",
        gstPercent: 5,
      },
    });
    const gulabJamun = await prisma.menuItem.create({
      data: {
        restaurantId: spice.id,
        categoryId: desserts.id,
        name: "Hot Gulab Jamun (2 pcs)",
        price: 90,
        vegType: "VEG",
        gstPercent: 5,
      },
    });

    // Tables
    const t1 = await prisma.diningTable.create({
      data: { restaurantId: spice.id, name: "T1", area: "Main Hall", capacity: 4, status: "AVAILABLE" },
    });
    const t2 = await prisma.diningTable.create({
      data: { restaurantId: spice.id, name: "T2", area: "Main Hall", capacity: 4, status: "OCCUPIED" },
    });
    await prisma.diningTable.createMany({
      data: [
        { restaurantId: spice.id, name: "T3", area: "Main Hall", capacity: 2, status: "AVAILABLE" },
        { restaurantId: spice.id, name: "T4", area: "Main Hall", capacity: 6, status: "AVAILABLE" },
      ],
    });
    const ac1 = await prisma.diningTable.create({
      data: { restaurantId: spice.id, name: "AC-1", area: "AC Section", capacity: 6, status: "OCCUPIED" },
    });
    await prisma.diningTable.createMany({
      data: [
        { restaurantId: spice.id, name: "AC-2", area: "AC Section", capacity: 4, status: "AVAILABLE" },
        { restaurantId: spice.id, name: "G-1", area: "Garden", capacity: 4, status: "AVAILABLE" },
        { restaurantId: spice.id, name: "G-2", area: "Garden", capacity: 4, status: "AVAILABLE" },
      ],
    });

    // Today's Paid Bills (so Today Reports & Bill History look realistic right away)
    const now = new Date();
    const minutesAgo = (m: number) => new Date(now.getTime() - m * 60000);

    await prisma.order.create({
      data: {
        restaurantId: spice.id,
        orderNumber: 1,
        billNumber: "RST-1001-0001",
        tableId: t1.id,
        orderType: "DINE_IN",
        status: "PAID",
        subtotal: 675,
        taxAmount: 33.75,
        discountAmount: 0,
        totalAmount: 708.75,
        paymentMode: "UPI",
        createdById: ownerUser.id,
        createdAt: minutesAgo(180),
        closedAt: minutesAgo(140),
        items: {
          create: [
            { menuItemId: paneerButter.id, itemName: "Paneer Butter Masala", unitPrice: 270, quantity: 1, gstPercent: 5, kotNumber: 1, sentToKitchen: true },
            { menuItemId: butterNaan.id, itemName: "Butter Naan", unitPrice: 55, quantity: 3, gstPercent: 5, kotNumber: 1, sentToKitchen: true },
            { menuItemId: coldCoffee.id, itemName: "Cold Coffee", unitPrice: 120, quantity: 2, gstPercent: 5, kotNumber: 2, sentToKitchen: true },
          ],
        },
      },
    });

    await prisma.order.create({
      data: {
        restaurantId: spice.id,
        orderNumber: 2,
        billNumber: "RST-1001-0002",
        orderType: "TAKEAWAY",
        status: "PAID",
        subtotal: 620,
        taxAmount: 31,
        discountAmount: 20,
        totalAmount: 631,
        paymentMode: "CASH",
        customerName: "Sneha Kulkarni",
        createdById: ownerUser.id,
        createdAt: minutesAgo(120),
        closedAt: minutesAgo(110),
        items: {
          create: [
            { menuItemId: chickenBiryani.id, itemName: "Hyderabadi Chicken Biryani", unitPrice: 310, quantity: 2, gstPercent: 5, kotNumber: 3, sentToKitchen: true },
          ],
        },
      },
    });

    await prisma.order.create({
      data: {
        restaurantId: spice.id,
        orderNumber: 3,
        billNumber: "RST-1001-0003",
        tableId: t1.id,
        orderType: "DINE_IN",
        status: "PAID",
        subtotal: 860,
        taxAmount: 43,
        discountAmount: 0,
        totalAmount: 903,
        paymentMode: "CARD",
        createdById: ownerUser.id,
        createdAt: minutesAgo(95),
        closedAt: minutesAgo(60),
        items: {
          create: [
            { menuItemId: chicken65.id, itemName: "Chicken 65", unitPrice: 260, quantity: 1, gstPercent: 5, kotNumber: 4, sentToKitchen: true },
            { menuItemId: butterChicken.id, itemName: "Butter Chicken", variantName: "Full", unitPrice: 340, quantity: 1, gstPercent: 5, kotNumber: 4, sentToKitchen: true },
            { menuItemId: jeeraRice.id, itemName: "Jeera Rice", variantName: "Full", unitPrice: 150, quantity: 1, gstPercent: 5, kotNumber: 5, sentToKitchen: true },
            { menuItemId: butterNaan.id, itemName: "Butter Naan", unitPrice: 55, quantity: 2, gstPercent: 5, kotNumber: 5, sentToKitchen: true },
          ],
        },
      },
    });

    await prisma.order.create({
      data: {
        restaurantId: spice.id,
        orderNumber: 4,
        billNumber: "RST-1001-0004",
        orderType: "DELIVERY",
        status: "PAID",
        subtotal: 440,
        taxAmount: 22,
        discountAmount: 0,
        totalAmount: 462,
        paymentMode: "UPI",
        customerName: "Arjun Mehta",
        customerPhone: "9822001122",
        createdById: ownerUser.id,
        createdAt: minutesAgo(75),
        closedAt: minutesAgo(55),
        items: {
          create: [
            { menuItemId: dalMakhani.id, itemName: "Dal Makhani", unitPrice: 220, quantity: 1, gstPercent: 5, kotNumber: 6, sentToKitchen: true },
            { menuItemId: springRoll.id, itemName: "Veg Crispy Spring Roll", unitPrice: 160, quantity: 1, gstPercent: 5, kotNumber: 6, sentToKitchen: true },
            { menuItemId: masalaChaas.id, itemName: "Masala Chaas", unitPrice: 60, quantity: 1, gstPercent: 5, kotNumber: 6, sentToKitchen: true },
          ],
        },
      },
    });

    await prisma.order.create({
      data: {
        restaurantId: spice.id,
        orderNumber: 5,
        billNumber: "RST-1001-0005",
        orderType: "TAKEAWAY",
        status: "PAID",
        subtotal: 230,
        taxAmount: 11.5,
        discountAmount: 0,
        totalAmount: 241.5,
        paymentMode: "UPI",
        createdById: ownerUser.id,
        createdAt: minutesAgo(45),
        closedAt: minutesAgo(40),
        items: {
          create: [
            { menuItemId: paneerTikka.id, itemName: "Paneer Tikka", variantName: "Half (4 pcs)", unitPrice: 140, quantity: 1, gstPercent: 5, kotNumber: 7, sentToKitchen: true },
            { menuItemId: gulabJamun.id, itemName: "Hot Gulab Jamun (2 pcs)", unitPrice: 90, quantity: 1, gstPercent: 5, kotNumber: 7, sentToKitchen: true },
          ],
        },
      },
    });

    // 1 Cancelled/Void Order for Audit Visibility
    await prisma.order.create({
      data: {
        restaurantId: spice.id,
        orderNumber: 6,
        orderType: "TAKEAWAY",
        status: "CANCELLED",
        subtotal: 120,
        taxAmount: 6,
        totalAmount: 126,
        createdById: ownerUser.id,
        createdAt: minutesAgo(35),
        closedAt: minutesAgo(32),
        items: {
          create: [
            { menuItemId: coldCoffee.id, itemName: "Cold Coffee", unitPrice: 120, quantity: 1, gstPercent: 5, kotNumber: 8, sentToKitchen: true },
          ],
        },
      },
    });

    // 2 Open Live Table Orders (so user immediately sees running tables on /pos!)
    await prisma.order.create({
      data: {
        restaurantId: spice.id,
        orderNumber: 7,
        tableId: t2.id,
        orderType: "DINE_IN",
        status: "OPEN",
        subtotal: 570,
        taxAmount: 28.5,
        totalAmount: 598.5,
        createdById: ownerUser.id,
        createdAt: minutesAgo(20),
        items: {
          create: [
            { menuItemId: paneerTikka.id, itemName: "Paneer Tikka", variantName: "Full (8 pcs)", unitPrice: 240, quantity: 1, gstPercent: 5, kotNumber: 12, sentToKitchen: true },
            { menuItemId: dalMakhani.id, itemName: "Dal Makhani", unitPrice: 220, quantity: 1, gstPercent: 5, kotNumber: 13, sentToKitchen: true },
            { menuItemId: butterNaan.id, itemName: "Butter Naan", unitPrice: 55, quantity: 2, gstPercent: 5, kotNumber: 13, sentToKitchen: true },
          ],
        },
      },
    });

    await prisma.order.create({
      data: {
        restaurantId: spice.id,
        orderNumber: 8,
        tableId: ac1.id,
        orderType: "DINE_IN",
        status: "OPEN",
        subtotal: 520,
        taxAmount: 26,
        totalAmount: 546,
        createdById: ownerUser.id,
        createdAt: minutesAgo(10),
        items: {
          create: [
            { menuItemId: butterChicken.id, itemName: "Butter Chicken", variantName: "Half", unitPrice: 210, quantity: 1, gstPercent: 5, kotNumber: 14, sentToKitchen: true },
            { menuItemId: chickenBiryani.id, itemName: "Hyderabadi Chicken Biryani", unitPrice: 310, quantity: 1, gstPercent: 5, kotNumber: 14, sentToKitchen: true },
          ],
        },
      },
    });
  }

  // 4. Seed Restaurant #2: Brew & Crust Bistro (to demonstrate multi-tenant isolation!)
  const existingBrew = await prisma.restaurant.findUnique({ where: { code: "RST-1002" } });
  if (!existingBrew) {
    const endsAt = new Date();
    endsAt.setDate(endsAt.getDate() + 30);

    const brew = await prisma.restaurant.create({
      data: {
        code: "RST-1002",
        name: "Brew & Crust Bistro",
        ownerName: "Neha Joshi",
        ownerEmail: "owner@brewandcrust.in",
        ownerPhone: "9811223344",
        address: "Koramangala 4th Block, Bengaluru",
        gstin: "29AABCB1234F1Z2",
        receiptFooter: "Freshly Brewed Every Day!",
        planId: monthlyPlan.id,
        subscriptionStatus: "ACTIVE",
        subscriptionEndsAt: endsAt,
      },
    });

    await prisma.user.create({
      data: {
        restaurantId: brew.id,
        loginId: "owner@brewandcrust.in",
        name: "Neha Joshi",
        role: "OWNER",
        passwordHash: demoPassHash,
        pinCode: "1111",
      },
    });

    const coffeeCat = await prisma.category.create({
      data: { restaurantId: brew.id, name: "Specialty Coffee", sortOrder: 1 },
    });
    const bakeryCat = await prisma.category.create({
      data: { restaurantId: brew.id, name: "Wood-Fired & Bakery", sortOrder: 2 },
    });

    await prisma.menuItem.createMany({
      data: [
        { restaurantId: brew.id, categoryId: coffeeCat.id, name: "Cappuccino", price: 180, vegType: "VEG", gstPercent: 5 },
        { restaurantId: brew.id, categoryId: coffeeCat.id, name: "Iced Pour Over", price: 210, vegType: "VEG", gstPercent: 5 },
        { restaurantId: brew.id, categoryId: bakeryCat.id, name: "Margherita Pizza", price: 390, vegType: "VEG", gstPercent: 5 },
        { restaurantId: brew.id, categoryId: bakeryCat.id, name: "Butter Croissant", price: 140, vegType: "EGG", gstPercent: 5 },
      ],
    });

    await prisma.diningTable.createMany({
      data: [
        { restaurantId: brew.id, name: "B1", area: "Cafe Indoor", capacity: 2 },
        { restaurantId: brew.id, name: "B2", area: "Cafe Indoor", capacity: 4 },
        { restaurantId: brew.id, name: "Patio-1", area: "Outdoor", capacity: 4 },
      ],
    });
  }

  // 5. Seed Restaurant #3: Biryani Junction (Suspended sample for Super Admin demo)
  const existingBiryani = await prisma.restaurant.findUnique({ where: { code: "RST-1003" } });
  if (!existingBiryani) {
    const expiredDate = new Date();
    expiredDate.setDate(expiredDate.getDate() - 5);

    const bj = await prisma.restaurant.create({
      data: {
        code: "RST-1003",
        name: "Biryani Junction",
        ownerName: "Imran Khan",
        ownerEmail: "info@biryanijunction.in",
        ownerPhone: "9900112233",
        address: "Banjara Hills, Hyderabad",
        planId: monthlyPlan.id,
        subscriptionStatus: "SUSPENDED",
        subscriptionEndsAt: expiredDate,
      },
    });

    await prisma.user.create({
      data: {
        restaurantId: bj.id,
        loginId: "info@biryanijunction.in",
        name: "Imran Khan",
        role: "OWNER",
        passwordHash: demoPassHash,
      },
    });
  }

  console.log("Rich demo seed completed successfully.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
