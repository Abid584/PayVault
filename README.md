# PayVault

PayVault is a digital wallet web app: add money, send it to other people, pay merchants and withdraw to a bank, with separate screens for merchants, auditors and administrators. It is a university project for Advanced Database Management Systems (CS-431), designed around a PostgreSQL 16 database.

**This repository holds the website.** It runs on mock data, so no database or server is needed. A mock service layer in TypeScript follows the rules of the database design: its stored procedures, views and triggers. All money is simulated; this is not a real payment system.

## Features

**Customers**
- Register and log in, with a temporary lock after repeated wrong passwords
- Dashboard with balance, money on hold, recent activity and the daily send limit
- Add money, send money, pay a merchant and withdraw, each with a review step before anything moves
- Transaction history with filters, transaction details and monthly statements
- Linked bank accounts (simulated) and a profile with KYC level and limits

**Merchants**
- A separate merchant wallet and a payment code customers can pay to
- Sales per day, with a chart and a table

**Auditors and administrators**
- Users, merchants and every transaction, with the debit and credit ledger entries
- Administrators can lock users, freeze wallets, change KYC levels, suspend merchants and reverse payments
- Audit log with before and after values, login attempts, reports and integrity checks
- Auditors see everything but can change nothing

## Database ideas the app demonstrates

- **Double-entry ledger:** every successful transaction writes one debit and one equal credit.
- **Idempotency keys:** retrying a request never moves money twice.
- **Holds:** a withdrawal keeps the money locked until the bank answers.
- **Failures are recorded:** a declined transaction stays in the history with its reason.
- **Append-only records:** ledger and audit entries are never edited or deleted.
- **Role-based access:** customers see only their own rows.

Every page has a "Behind this page" panel that names the tables, views, procedures and triggers it would use.

## Built with

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui, TanStack Query, React Hook Form, Zod, Recharts and Vitest.

## Run it

You need Node.js 24 or later.

```bash
cd web
npm install
npm run dev          # http://localhost:3000
```

For a faster demonstration, use `npm run build` and then `npm start`.

Checks:

```bash
npm test
npm run lint
npm run build
npx tsc --noEmit     # after a build, which generates the route types
```

## Demo accounts

The password of every account is `Password@123`. The login page has buttons that fill in four of them.

| Email | Role |
|---|---|
| `ayesha@example.com` | Customer |
| `bilal@example.com` | Customer with a withdrawal waiting for the bank |
| `sara@example.com` | Customer |
| `usman@example.com` | Customer with the lowest limits |
| `hamza@example.com` | Merchant, Chai Junction (`CHAIJ001`) |
| `nida@example.com` | Merchant, UMT Book Store (`UMTBOOK1`) |
| `admin@payvault.test` | Administrator |
| `auditor@payvault.test` | Auditor |

The demo data is kept in your browser. The account menu has **Reset demo data** to start again, and **Make the next request fail** to show the error handling.

## Folder structure

```text
web/src/
  app/          one folder per page
  components/   interface parts
  hooks/        data hooks used by the pages
  services/     the data layer; mock/ stands in for the database
  lib/          money, dates, validation and labels
  types/        database rows, views and the service interface
```

Data flows one way: **page → hook → service → mock**. A real database can replace the mock without changing the pages.

## Limitations

Login, roles and limits are enforced in the browser only, and demo passwords are stored there as plain text. That is acceptable for a demonstration and not for real use. Real enforcement belongs on a server and in the database.
