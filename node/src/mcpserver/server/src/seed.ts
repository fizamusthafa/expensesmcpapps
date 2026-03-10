import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ensureTables,
  expensesTable,
  policiesTable,
  usersTable,
} from "./db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_DIR = path.resolve(__dirname, "..", "..", "db");

function loadJson<T>(file: string): T[] {
  const raw = fs.readFileSync(path.join(DB_DIR, file), "utf-8");
  const parsed = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed : parsed.rows;
}

function stringify(value: unknown): string {
  return typeof value === "string" ? value : JSON.stringify(value);
}

async function seed() {
  console.log("🌱 Seeding Expense Intelligence database...\n");
  await ensureTables();

  // ── Expenses ─────────────────────────────────────────────────────────
  console.log("💳 Seeding Expenses...");
  const expenses = loadJson<any>("expenses.json");
  for (const e of expenses) {
    await expensesTable.upsertEntity(
      {
        partitionKey: "expenses",
        rowKey: e.id,
        submitter: e.submitter,
        submitterEmail: e.submitterEmail,
        vendor: e.vendor,
        amount: e.amount,
        currency: e.currency,
        date: e.date,
        category: e.category,
        subcategory: e.subcategory,
        status: e.status,
        receiptUrl: e.receiptUrl,
        businessPurpose: e.businessPurpose,
        attendees: stringify(e.attendees),
        approver: e.approver ?? "",
        approvedDate: e.approvedDate ?? "",
        policyCheckResult: stringify(e.policyCheckResult ?? {}),
        notes: stringify(e.notes ?? []),
        createdAt: e.createdAt,
        updatedAt: e.updatedAt,
      },
      "Replace"
    );
    console.log(`  ✓ ${e.id} - ${e.vendor} ($${e.amount})`);
  }

  // ── Policies ─────────────────────────────────────────────────────────
  console.log("\n📜 Seeding Policy Rules...");
  const policies = loadJson<any>("policies.json");
  for (const p of policies) {
    await policiesTable.upsertEntity(
      {
        partitionKey: "policies",
        rowKey: p.id,
        code: p.code,
        category: p.category,
        name: p.name,
        description: p.description,
        threshold: p.threshold,
        action: p.action,
        severity: p.severity,
        requiredFields: stringify(p.requiredFields ?? []),
      },
      "Replace"
    );
    console.log(`  ✓ ${p.code} - ${p.name}`);
  }

  // ── Users ────────────────────────────────────────────────────────────
  console.log("\n👤 Seeding Users...");
  const users = loadJson<any>("users.json");
  for (const u of users) {
    await usersTable.upsertEntity(
      {
        partitionKey: "users",
        rowKey: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        department: u.department,
        manager: u.manager,
        managerId: u.managerId,
      },
      "Replace"
    );
    console.log(`  ✓ ${u.name} (${u.role})`);
  }

  console.log("\n✅ Seeding complete!");
}

seed().catch(console.error);
