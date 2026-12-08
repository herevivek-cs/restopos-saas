# RestoPOS Cloud — Multi-Tenant Restaurant POS SaaS (MVP)

A Petpooja-style multi-tenant Restaurant POS SaaS built for fast 2-day deployment:
- **Public Pricing & Razorpay Auto-Onboarding (`/`)**: Restaurant owners pay -> backend verifies payment -> auto-creates restaurant workspace, login ID, temporary password, starter categories & tables.
- **Super Admin (`/super-admin`)**: View all restaurants, activate/suspend, extend subscriptions (+30d).
- **Restaurant Admin (`/admin`)**: Self-service Menu Builder (categories, Veg/Non-Veg, GST %, Half/Full variants), Tables & Areas, Staff & PINs, Receipt/GSTIN/FSSAI settings, Today's Reports.
- **Cloud POS & KOT (`/pos`)**: Dine-in/Takeaway/Delivery, Table status, KOT sending, Cash/UPI/Card/Split settlement, and 80mm thermal print layout.

## Local Setup (Laptop)
```bash
npm install
npx prisma db push
npm run db:seed
npm run dev
```
Open http://localhost:3000

### Demo Accounts (Seeded)
- **Restaurant Owner:** `demo@spicegarden.in` / `Demo@123`
- **Super Admin:** `superadmin@restopos.local` / `Admin@123`

## 2-Day Production Deployment Checklist
1. **PostgreSQL (Neon / Supabase):** Switch `provider = "sqlite"` in `prisma/schema.prisma` to `provider = "postgresql"` and set `DATABASE_URL` to your Postgres connection string.
2. **Razorpay:** Add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` (point webhook to `https://yourdomain.com/api/onboarding/webhook` for `payment.captured` & `order.paid`).
3. **Email (Resend / Gmail SMTP):** Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` so new restaurants receive their login ID & password via email.
4. **Deploy to Vercel:** Push to GitHub -> Import on Vercel -> Add env vars -> Run `npx prisma db push && npm run db:seed` against production DB.
