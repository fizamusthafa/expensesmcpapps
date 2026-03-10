import { TableClient } from "@azure/data-tables";

const CONNECTION_STRING =
  process.env.AZURE_STORAGE_CONNECTION_STRING ??
  "DefaultEndpointsProtocol=http;AccountName=devstoreaccount1;AccountKey=Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==;TableEndpoint=http://127.0.0.1:10002/devstoreaccount1;";

const opts = { allowInsecureConnection: true };

// ── Table Clients ──────────────────────────────────────────────────────
export const expensesTable = TableClient.fromConnectionString(CONNECTION_STRING, "Expenses", opts);
export const policiesTable = TableClient.fromConnectionString(CONNECTION_STRING, "Policies", opts);
export const usersTable = TableClient.fromConnectionString(CONNECTION_STRING, "Users", opts);

export async function ensureTables() {
  const tables = [expensesTable, policiesTable, usersTable];
  for (const table of tables) {
    try {
      await table.createTable();
    } catch {
      /* already exists */
    }
  }
}

// ── Entity Interfaces ──────────────────────────────────────────────────
export interface ExpenseEntity {
  partitionKey: string;
  rowKey: string;
  submitter: string;
  submitterEmail: string;
  vendor: string;
  amount: number;
  currency: string;
  date: string;
  category: string;
  subcategory: string;
  status: string;
  receiptUrl: string;
  businessPurpose: string;
  attendees: string; // JSON array
  approver: string;
  approvedDate: string;
  policyCheckResult: string; // JSON object
  notes: string; // JSON array
  createdAt: string;
  updatedAt: string;
}

export interface PolicyEntity {
  partitionKey: string;
  rowKey: string;
  code: string;
  category: string;
  name: string;
  description: string;
  threshold: number;
  action: string;
  severity: string;
  requiredFields: string; // JSON array
}

export interface UserEntity {
  partitionKey: string;
  rowKey: string;
  name: string;
  email: string;
  role: string;
  department: string;
  manager: string;
  managerId: string;
}

// ── Generic CRUD helpers ───────────────────────────────────────────────
async function listAll<T extends object>(table: TableClient): Promise<T[]> {
  const results: T[] = [];
  for await (const entity of table.listEntities<T>()) {
    results.push(entity);
  }
  return results;
}

async function getById<T extends object>(
  table: TableClient,
  partition: string,
  id: string
): Promise<T | null> {
  try {
    return await table.getEntity<T>(partition, id);
  } catch {
    return null;
  }
}

async function updateEntity<T extends object>(
  table: TableClient,
  partition: string,
  id: string,
  updates: Record<string, unknown>
): Promise<T | null> {
  const existing = await getById<T>(table, partition, id);
  if (!existing) return null;
  const merged: Record<string, unknown> = {
    ...(existing as Record<string, unknown>),
  };
  for (const [key, value] of Object.entries(updates)) {
    merged[key] =
      Array.isArray(value) ||
      (typeof value === "object" && value !== null)
        ? JSON.stringify(value)
        : value;
  }
  await table.updateEntity(
    { partitionKey: partition, rowKey: id, ...merged } as any,
    "Replace"
  );
  return getById<T>(table, partition, id);
}

// ── Expenses ───────────────────────────────────────────────────────────
export const getAllExpenses = () => listAll<ExpenseEntity>(expensesTable);

export const getExpenseById = (id: string) =>
  getById<ExpenseEntity>(expensesTable, "expenses", id);

export const updateExpense = (id: string, updates: Record<string, unknown>) =>
  updateEntity<ExpenseEntity>(expensesTable, "expenses", id, updates);

export async function createExpense(
  fields: Record<string, unknown>
): Promise<ExpenseEntity> {
  const all = await getAllExpenses();
  const maxNum = all.reduce((max, e) => {
    const m = e.rowKey.match(/^EXP-(\d+)$/);
    return m ? Math.max(max, parseInt(m[1], 10)) : max;
  }, 0);
  const newId = `EXP-${String(maxNum + 1).padStart(3, "0")}`;
  const now = new Date().toISOString();

  const entity: Record<string, unknown> = {
    partitionKey: "expenses",
    rowKey: newId,
    submitter: fields.submitter ?? "",
    submitterEmail: fields.submitterEmail ?? "",
    vendor: fields.vendor ?? "",
    amount: fields.amount ?? 0,
    currency: fields.currency ?? "USD",
    date: fields.date ?? now.split("T")[0],
    category: fields.category ?? "Uncategorized",
    subcategory: fields.subcategory ?? "",
    status: fields.status ?? "pending",
    receiptUrl: fields.receiptUrl ?? "",
    businessPurpose: fields.businessPurpose ?? "",
    attendees: JSON.stringify(fields.attendees ?? []),
    approver: fields.approver ?? "",
    approvedDate: fields.approvedDate ?? "",
    policyCheckResult: JSON.stringify(
      fields.policyCheckResult ?? { passed: true, violations: [], warnings: [] }
    ),
    notes: JSON.stringify(fields.notes ?? []),
    createdAt: now,
    updatedAt: now,
  };
  await expensesTable.createEntity(entity as any);
  return (await getById<ExpenseEntity>(
    expensesTable,
    "expenses",
    newId
  ))!;
}

export async function getExpensesBySubmitter(
  submitter: string
): Promise<ExpenseEntity[]> {
  const all = await getAllExpenses();
  const s = submitter.toLowerCase();
  return all.filter((e) => e.submitter.toLowerCase().includes(s));
}

export async function getExpensesByStatus(
  status: string
): Promise<ExpenseEntity[]> {
  const all = await getAllExpenses();
  const s = status.toLowerCase();
  return all.filter((e) => e.status.toLowerCase() === s);
}

// ── Policies ───────────────────────────────────────────────────────────
export const getAllPolicies = () => listAll<PolicyEntity>(policiesTable);

export const getPolicyById = (id: string) =>
  getById<PolicyEntity>(policiesTable, "policies", id);

export async function getPoliciesByCategory(
  category: string
): Promise<PolicyEntity[]> {
  const all = await getAllPolicies();
  const c = category.toLowerCase();
  return all.filter(
    (p) =>
      p.category.toLowerCase() === c ||
      p.category.toLowerCase() === "all"
  );
}

// ── Users ──────────────────────────────────────────────────────────────
export const getAllUsers = () => listAll<UserEntity>(usersTable);

export const getUserById = (id: string) =>
  getById<UserEntity>(usersTable, "users", id);

export async function getUserByEmail(
  email: string
): Promise<UserEntity | null> {
  const all = await getAllUsers();
  return all.find((u) => u.email.toLowerCase() === email.toLowerCase()) ?? null;
}
