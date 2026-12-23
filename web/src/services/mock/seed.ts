// The demo data (plan 6.5). Balances are never typed in: everything goes through the procedures.
import { startOfToday } from "@/lib/dates";
import { uuid } from "@/lib/uuid";
import type { Id } from "@/types/database";
import * as sp from "./procedures";
import { emptyDb, type MockDb } from "./store";

export const DEMO_PASSWORD = "Password@123";

const PEOPLE = [
  ["Ayesha Khan", "ayesha@example.com", "03001234561"],
  ["Bilal Ahmed", "bilal@example.com", "03001234562"],
  ["Sara Malik", "sara@example.com", "03001234563"],
  ["Usman Tariq", "usman@example.com", "03001234564"],
  ["Hamza Iqbal", "hamza@example.com", "03001234565"],
  ["Nida Hussain", "nida@example.com", "03001234566"],
  ["PayVault Admin", "admin@payvault.test", "03001234567"],
  ["PayVault Auditor", "auditor@payvault.test", "03001234568"],
] as const;

const AYESHA = "1", BILAL = "2", SARA = "3", USMAN = "4", HAMZA = "5", NIDA = "6", ADMIN = "7", AUDITOR = "8";
const CHAI = "CHAIJ001", BOOKS = "UMTBOOK1";

export function buildSeed(now: Date = new Date()): MockDb {
  const db = emptyDb();
  const today = startOfToday(now).getTime();

  /** A context at "days before today" and a Pakistani time of day. */
  const at = (daysAgo: number, time = "09:00", dbUser: sp.Context["dbUser"] = "pv_app"): sp.Context => {
    const [hours, minutes] = time.split(":").map(Number);
    return { db, now: new Date(today - daysAgo * 86_400_000 + (hours * 60 + minutes) * 60_000), appUser: null, dbUser };
  };

  db.roles = [
    { role_id: 1, role_name: "customer", description: "Holds a personal wallet, adds money, sends money, pays merchants" },
    { role_id: 2, role_name: "merchant", description: "Receives payments into a merchant wallet" },
    { role_id: 3, role_name: "auditor", description: "Read-only access to transactions, ledger and audit log" },
    { role_id: 4, role_name: "admin", description: "Manages users and wallets, can reverse transactions" },
  ];
  db.kyc_tiers = [
    { tier_id: 1, tier_name: "Basic (phone verified)", daily_send_limit: "25000.00", max_wallet_balance: "200000.00" },
    { tier_id: 2, tier_name: "Standard (CNIC verified)", daily_send_limit: "200000.00", max_wallet_balance: "1000000.00" },
    { tier_id: 3, tier_name: "Business", daily_send_limit: "1000000.00", max_wallet_balance: "10000000.00" },
  ];

  sp.insertWallet(at(76), null, "system", "BANK_SETTLEMENT");
  for (const [name, email, phone] of PEOPLE) sp.registerUser(at(76), name, email, phone, `mock:${DEMO_PASSWORD}`);

  const setup = at(76, "10:00", "pv_admin");
  setup.appUser = ADMIN;
  for (const user of db.users) {
    const tier = [AYESHA, BILAL, SARA].includes(user.user_id) ? 2 : [HAMZA, NIDA].includes(user.user_id) ? 3 : 1;
    sp.updateUser(setup, user, { kyc_tier_id: tier });
  }
  sp.grantRole(setup, ADMIN, "admin");
  sp.grantRole(setup, AUDITOR, "auditor");

  sp.createMerchant(at(76, "11:00"), HAMZA, "Chai Junction", CHAI, "food");
  sp.createMerchant(at(76, "11:05"), NIDA, "UMT Book Store", BOOKS, "education");

  const banks: [Id, string, string][] = [
    [AYESHA, "Meezan Bank", "4321"], [BILAL, "HBL", "8765"], [SARA, "UBL", "1122"],
    [USMAN, "Bank Alfalah", "3344"], [HAMZA, "MCB", "5566"],
  ];
  const bankOf = new Map(banks.map(([user, bank, last4]) => [user, sp.addFundingSource(at(76, "12:00"), user, bank, last4)]));

  const deposit = (days: number, time: string, user: Id, amount: string, declined = false) =>
    sp.deposit(at(days, time), user, bankOf.get(user)!, amount, uuid(), declined);
  const send = (days: number, time: string, user: Id, to: Id, amount: string, note: string) =>
    sp.transfer(at(days, time), user, PEOPLE[Number(to) - 1][2], amount, uuid(), note);
  const pay = (days: number, time: string, user: Id, code: string, amount: string, note: string | null = null) =>
    sp.payMerchant(at(days, time), user, code, amount, uuid(), note);
  const withdraw = (
    days: number, time: string, user: Id, amount: string,
    result: "success" | "rejected" | "pending", wallet: "user" | "merchant" = "user",
  ) => {
    const ctx = at(days, time);
    const id = sp.requestWithdrawal(ctx, user, bankOf.get(user)!, amount, uuid(), wallet);
    if (result !== "pending") sp.settleWithdrawal(ctx, id, result === "success");
  };

  deposit(75, "10:00", AYESHA, "50000");
  deposit(75, "10:05", BILAL, "30000");
  deposit(74, "09:30", SARA, "20000");
  deposit(74, "11:00", USMAN, "5000");
  deposit(74, "11:02", USMAN, "9000", true);
  send(70, "13:15", AYESHA, BILAL, "2500", "Lunch split");
  send(68, "16:40", BILAL, SARA, "1200", "Book money");
  send(66, "18:00", USMAN, AYESHA, "8000", "Rent share"); // fails: balance
  pay(64, "08:45", AYESHA, CHAI, "350", "Chai and paratha");
  pay(62, "12:20", SARA, BOOKS, "1850", "DBMS textbook");
  pay(60, "09:10", BILAL, CHAI, "220", "Tea");
  deposit(45, "10:00", AYESHA, "25000");
  pay(44, "13:00", USMAN, CHAI, "480");
  send(42, "17:30", AYESHA, USMAN, "6000", "Hostel dues");
  pay(40, "11:45", BILAL, BOOKS, "2400");
  pay(38, "09:20", AYESHA, CHAI, "640");
  send(36, "19:05", SARA, BILAL, "3000", "Trip share");
  withdraw(33, "10:30", AYESHA, "10000", "success");
  pay(31, "14:10", SARA, CHAI, "290");
  deposit(24, "09:00", BILAL, "15000");
  pay(21, "12:35", AYESHA, BOOKS, "3200", "Semester books");
  pay(18, "08:50", BILAL, CHAI, "410");
  send(16, "20:15", BILAL, AYESHA, "4500", "Internet bill");
  withdraw(13, "10:25", SARA, "2000", "rejected");
  pay(11, "13:40", USMAN, BOOKS, "950");
  withdraw(9, "11:00", HAMZA, "1200", "success", "merchant");
  pay(7, "09:35", SARA, CHAI, "375");
  const chargedTwice = pay(6, "15:20", AYESHA, CHAI, "560");
  sp.reverseTransaction(at(5, "10:00", "pv_admin"), ADMIN, chargedTwice, "Customer charged twice");
  send(4, "18:45", AYESHA, SARA, "1500", "Notes printing");
  pay(3, "12:10", BILAL, BOOKS, "1100");
  pay(2, "08:40", AYESHA, CHAI, "330");
  withdraw(1, "17:00", BILAL, "5000", "pending");
  pay(1, "19:30", USMAN, CHAI, "260");

  return db;
}
