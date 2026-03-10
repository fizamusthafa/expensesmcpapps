import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type {
  CallToolResult,
  ReadResourceResult,
} from "@modelcontextprotocol/sdk/types.js";
import {
  registerAppTool,
  registerAppResource,
  RESOURCE_MIME_TYPE,
} from "@modelcontextprotocol/ext-apps/server";
import { z } from "zod";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as db from "./db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ASSETS_DIR = path.resolve(__dirname, "..", "..", "assets");

// ── Widget HTML loader ─────────────────────────────────────────────────
async function readWidgetHtml(name: string): Promise<string> {
  const filePath = path.join(ASSETS_DIR, `${name}.html`);
  try {
    return await fs.readFile(filePath, "utf-8");
  } catch {
    return `<html><body><p>Widget "${name}" not built yet. Run: npm run build:widgets</p></body></html>`;
  }
}

// ── JSON parse helper ──────────────────────────────────────────────────
function safeJsonParse(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

// ── Entity parsers ─────────────────────────────────────────────────────
function parseExpense(entity: db.ExpenseEntity) {
  return {
    id: entity.rowKey,
    submitter: entity.submitter,
    submitterEmail: entity.submitterEmail,
    vendor: entity.vendor,
    amount: entity.amount,
    currency: entity.currency,
    date: entity.date,
    category: entity.category,
    subcategory: entity.subcategory,
    status: entity.status,
    receiptUrl: entity.receiptUrl,
    businessPurpose: entity.businessPurpose,
    attendees: safeJsonParse(entity.attendees),
    approver: entity.approver,
    approvedDate: entity.approvedDate,
    policyCheckResult: safeJsonParse(entity.policyCheckResult),
    notes: safeJsonParse(entity.notes),
    createdAt: entity.createdAt,
    updatedAt: entity.updatedAt,
  };
}

function parsePolicy(entity: db.PolicyEntity) {
  return {
    id: entity.rowKey,
    code: entity.code,
    category: entity.category,
    name: entity.name,
    description: entity.description,
    threshold: entity.threshold,
    action: entity.action,
    severity: entity.severity,
    requiredFields: safeJsonParse(entity.requiredFields),
  };
}

function parseUser(entity: db.UserEntity) {
  return {
    id: entity.rowKey,
    name: entity.name,
    email: entity.email,
    role: entity.role,
    department: entity.department,
    manager: entity.manager,
    managerId: entity.managerId,
  };
}

// ── Policy compliance engine ───────────────────────────────────────────
interface PolicyCheckResult {
  passed: boolean;
  violations: { rule: string; description: string; severity: string; action: string }[];
  warnings: { rule: string; description: string; severity: string; action: string }[];
  checkedRules: { rule: string; name: string; passed: boolean; description: string; severity: string }[];
}

async function checkCompliance(expense: ReturnType<typeof parseExpense>): Promise<PolicyCheckResult> {
  const allPolicies = (await db.getAllPolicies()).map(parsePolicy);
  const result: PolicyCheckResult = {
    passed: true,
    violations: [],
    warnings: [],
    checkedRules: [],
  };

  for (const policy of allPolicies) {
    // Determine if this rule applies to the expense category
    const policyCategory = policy.category.toLowerCase();
    const expenseCategory = expense.category.toLowerCase();
    const expenseSubcategory = (expense.subcategory ?? "").toLowerCase();

    const categoryMatches =
      policyCategory === "all" ||
      policyCategory === expenseCategory ||
      (policyCategory === "entertainment" &&
        (expenseSubcategory.includes("entertainment") ||
          expenseSubcategory.includes("client"))) ||
      (policyCategory === "gifts" &&
        (expenseCategory === "gifts" || expenseSubcategory.includes("gift")));

    if (!categoryMatches) continue;

    let passed = true;
    const requiredFields = Array.isArray(policy.requiredFields)
      ? (policy.requiredFields as string[])
      : [];

    // Check threshold-based rules
    if (policy.threshold > 0 && expense.amount > policy.threshold) {
      // Special case: Receipt Required rule (applies to amounts > $25, but having a receipt means pass)
      if (policy.code === "8.1") {
        if (!expense.receiptUrl) {
          passed = false;
        }
      } else {
        passed = false;
      }
    }

    // Check required-field rules
    if (requiredFields.length > 0) {
      for (const field of requiredFields) {
        const value = (expense as any)[field];
        if (!value || (Array.isArray(value) && value.length === 0)) {
          passed = false;
          break;
        }
      }
    }

    const ruleEntry = {
      rule: policy.code,
      name: policy.name,
      passed,
      description: policy.description,
      severity: policy.severity,
    };
    result.checkedRules.push(ruleEntry);

    if (!passed) {
      const entry = {
        rule: policy.code,
        description: policy.description,
        severity: policy.severity,
        action: policy.action,
      };
      if (policy.severity === "error") {
        result.violations.push(entry);
        result.passed = false;
      } else {
        result.warnings.push(entry);
      }
    }
  }

  return result;
}

// ── Auto-categorize expense based on vendor/description ────────────────
function autoCategorize(vendor: string): { category: string; subcategory: string } {
  const v = vendor.toLowerCase();
  if (v.includes("airline") || v.includes("delta") || v.includes("united") || v.includes("american") || v.includes("jetblue") || v.includes("southwest")) {
    return { category: "Travel", subcategory: "Airfare" };
  }
  if (v.includes("uber") || v.includes("lyft") || v.includes("cab") || v.includes("taxi")) {
    return { category: "Transportation", subcategory: "Rideshare" };
  }
  if (v.includes("marriott") || v.includes("hilton") || v.includes("hyatt") || v.includes("hotel") || v.includes("inn")) {
    return { category: "Lodging", subcategory: "Hotel" };
  }
  if (v.includes("office depot") || v.includes("staples") || v.includes("amazon")) {
    return { category: "Supplies", subcategory: "Office Supplies" };
  }
  if (v.includes("conference") || v.includes("summit") || v.includes("training") || v.includes("workshop")) {
    return { category: "Training", subcategory: "Conference Registration" };
  }
  if (v.includes("gift")) {
    return { category: "Gifts", subcategory: "Client Gift" };
  }
  // Default to Meals for restaurants
  return { category: "Meals", subcategory: "Business Meal" };
}

// ── Resource URIs ──────────────────────────────────────────────────────
const DASHBOARD_URI = "ui://expense/dashboard.html";
const RECEIPT_DETAIL_URI = "ui://expense/receipt-detail.html";
const POLICY_CHECKER_URI = "ui://expense/policy-checker.html";
const APPROVAL_FORM_URI = "ui://expense/approval-form.html";

// ── MCP Server Factory ─────────────────────────────────────────────────
export function createMcpServer(): McpServer {
  const server = new McpServer({
    name: "expense-intelligence-mcp",
    version: "1.0.0",
  });

  // ══════════════════════════════════════════════════════════════════════
  //  APP RESOURCES — Widget HTML (mimeType: text/html;profile=mcp-app)
  // ══════════════════════════════════════════════════════════════════════
  registerAppResource(
    server,
    "Expense Dashboard",
    DASHBOARD_URI,
    {
      mimeType: RESOURCE_MIME_TYPE,
      description: "Expense dashboard interactive widget with KPI cards, category breakdown, and filterable expense grid",
    },
    async (): Promise<ReadResourceResult> => {
      const html = await readWidgetHtml("expense-dashboard");
      return {
        contents: [
          { uri: DASHBOARD_URI, mimeType: RESOURCE_MIME_TYPE, text: html },
        ],
      };
    }
  );

  registerAppResource(
    server,
    "Receipt Detail",
    RECEIPT_DETAIL_URI,
    {
      mimeType: RESOURCE_MIME_TYPE,
      description: "Receipt detail widget showing parsed receipt data with editable fields",
    },
    async (): Promise<ReadResourceResult> => {
      const html = await readWidgetHtml("receipt-detail");
      return {
        contents: [
          { uri: RECEIPT_DETAIL_URI, mimeType: RESOURCE_MIME_TYPE, text: html },
        ],
      };
    }
  );

  registerAppResource(
    server,
    "Policy Checker",
    POLICY_CHECKER_URI,
    {
      mimeType: RESOURCE_MIME_TYPE,
      description: "Policy compliance checker widget showing pass/fail results for expense rules",
    },
    async (): Promise<ReadResourceResult> => {
      const html = await readWidgetHtml("policy-checker");
      return {
        contents: [
          { uri: POLICY_CHECKER_URI, mimeType: RESOURCE_MIME_TYPE, text: html },
        ],
      };
    }
  );

  registerAppResource(
    server,
    "Approval Form",
    APPROVAL_FORM_URI,
    {
      mimeType: RESOURCE_MIME_TYPE,
      description: "Expense approval form widget for managers to approve, reject, or return expenses",
    },
    async (): Promise<ReadResourceResult> => {
      const html = await readWidgetHtml("approval-form");
      return {
        contents: [
          { uri: APPROVAL_FORM_URI, mimeType: RESOURCE_MIME_TYPE, text: html },
        ],
      };
    }
  );

  // ══════════════════════════════════════════════════════════════════════
  //  APP TOOLS — Widget tools (tool + UI resource linked via _meta)
  // ══════════════════════════════════════════════════════════════════════

  // ── Show Expense Dashboard ───────────────────────────────────────────
  registerAppTool(
    server,
    "show-expense-dashboard",
    {
      title: "Show Expense Dashboard",
      description:
        "Displays the expense dashboard with all expenses, KPI cards (total spend, pending count, flagged count), " +
        "category breakdown, and status filters. Supports filtering by status, category, date range, and submitter name. " +
        "When the user mentions a person's name, pass it as the submitter parameter.",
      inputSchema: {
        status: z
          .string()
          .optional()
          .describe(
            "Filter expenses by status (e.g. 'all', 'pending', 'approved', 'rejected', 'flagged')"
          ),
        category: z
          .string()
          .optional()
          .describe(
            "Filter by category (e.g. 'Meals', 'Travel', 'Transportation', 'Lodging', 'Supplies', 'Training', 'Gifts')"
          ),
        submitter: z
          .string()
          .optional()
          .describe(
            "Filter by submitter name. Supports partial, case-insensitive matching."
          ),
        dateRange: z
          .string()
          .optional()
          .describe(
            "Date range filter (e.g. 'last-7-days', 'last-30-days', 'this-month', 'last-month')"
          ),
      },
      annotations: { readOnlyHint: true },
      _meta: { ui: { resourceUri: DASHBOARD_URI } },
    },
    async ({ status, category, submitter, dateRange }): Promise<CallToolResult> => {
      let expenses = (await db.getAllExpenses()).map(parseExpense);

      if (status && status !== "all") {
        const s = status.toLowerCase();
        expenses = expenses.filter((e) => e.status.toLowerCase() === s);
      }
      if (category) {
        const c = category.toLowerCase();
        expenses = expenses.filter((e) => e.category.toLowerCase() === c);
      }
      if (submitter) {
        const n = submitter.toLowerCase();
        expenses = expenses.filter((e) =>
          e.submitter.toLowerCase().includes(n)
        );
      }
      if (dateRange) {
        const now = new Date();
        let startDate: Date;
        switch (dateRange) {
          case "last-7-days":
            startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
            break;
          case "last-30-days":
            startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
            break;
          case "this-month":
            startDate = new Date(now.getFullYear(), now.getMonth(), 1);
            break;
          case "last-month":
            startDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
            break;
          default:
            startDate = new Date(0);
        }
        expenses = expenses.filter((e) => new Date(e.date) >= startDate);
      }

      const policies = (await db.getAllPolicies()).map(parsePolicy);

      return {
        content: [
          { type: "text", text: `Loaded ${expenses.length} expenses.` },
        ],
        structuredContent: {
          expenses,
          policies,
        },
      };
    }
  );

  // ── Show Receipt Detail ──────────────────────────────────────────────
  registerAppTool(
    server,
    "show-receipt-detail",
    {
      title: "Show Receipt Detail",
      description:
        "Displays detailed information about a specific expense receipt including vendor, date, amount, line items, " +
        "tax, tip, category, and compliance status. Use expense ID (e.g. 'EXP-001').",
      inputSchema: {
        expenseId: z
          .string()
          .describe("The expense ID to look up (e.g. 'EXP-001')"),
      },
      annotations: { readOnlyHint: true },
      _meta: { ui: { resourceUri: RECEIPT_DETAIL_URI } },
    },
    async ({ expenseId }): Promise<CallToolResult> => {
      const entity = await db.getExpenseById(expenseId);
      if (!entity) {
        return {
          content: [
            { type: "text", text: `Expense "${expenseId}" not found.` },
          ],
        };
      }
      const expense = parseExpense(entity);
      const complianceResult = await checkCompliance(expense);
      const policies = (await db.getAllPolicies()).map(parsePolicy);

      return {
        content: [
          {
            type: "text",
            text: `Receipt: ${expense.vendor} — $${expense.amount.toFixed(2)} (${expense.category})`,
          },
        ],
        structuredContent: {
          expense,
          complianceResult,
          policies,
        },
      };
    }
  );

  // ── Show Policy Checker ──────────────────────────────────────────────
  registerAppTool(
    server,
    "show-policy-checker",
    {
      title: "Show Policy Checker",
      description:
        "Runs a compliance check on a specific expense against organizational expense policies and displays " +
        "pass/fail results for each applicable rule, with violation details and recommended actions.",
      inputSchema: {
        expenseId: z
          .string()
          .describe("The expense ID to check compliance for (e.g. 'EXP-002')"),
      },
      annotations: { readOnlyHint: true },
      _meta: { ui: { resourceUri: POLICY_CHECKER_URI } },
    },
    async ({ expenseId }): Promise<CallToolResult> => {
      const entity = await db.getExpenseById(expenseId);
      if (!entity) {
        return {
          content: [
            { type: "text", text: `Expense "${expenseId}" not found.` },
          ],
        };
      }
      const expense = parseExpense(entity);
      const complianceResult = await checkCompliance(expense);
      const policies = (await db.getAllPolicies()).map(parsePolicy);

      const passedCount = complianceResult.checkedRules.filter((r) => r.passed).length;
      const totalCount = complianceResult.checkedRules.length;

      return {
        content: [
          {
            type: "text",
            text: `Compliance check for ${expense.vendor} ($${expense.amount.toFixed(2)}): ${passedCount}/${totalCount} rules passed. ${complianceResult.violations.length} violation(s), ${complianceResult.warnings.length} warning(s).`,
          },
        ],
        structuredContent: {
          expense,
          complianceResult,
          policies,
        },
      };
    }
  );

  // ── Show Approval Form ───────────────────────────────────────────────
  registerAppTool(
    server,
    "show-approval-form",
    {
      title: "Show Approval Form",
      description:
        "Displays the expense approval form for a manager to review, approve, reject, or return an expense. " +
        "Shows expense summary, policy compliance results, submitter notes, and action buttons.",
      inputSchema: {
        expenseId: z
          .string()
          .describe("The expense ID to review for approval (e.g. 'EXP-003')"),
      },
      annotations: { readOnlyHint: true },
      _meta: { ui: { resourceUri: APPROVAL_FORM_URI } },
    },
    async ({ expenseId }): Promise<CallToolResult> => {
      const entity = await db.getExpenseById(expenseId);
      if (!entity) {
        return {
          content: [
            { type: "text", text: `Expense "${expenseId}" not found.` },
          ],
        };
      }
      const expense = parseExpense(entity);
      const complianceResult = await checkCompliance(expense);

      return {
        content: [
          {
            type: "text",
            text: `Approval form for ${expense.vendor} — $${expense.amount.toFixed(2)} submitted by ${expense.submitter}`,
          },
        ],
        structuredContent: {
          expense,
          complianceResult,
        },
      };
    }
  );

  // ══════════════════════════════════════════════════════════════════════
  //  DATA TOOLS — Non-widget tools (callable by both model and widgets)
  // ══════════════════════════════════════════════════════════════════════

  // ── Parse Receipt (mock — simulates Azure Document Intelligence) ─────
  server.tool(
    "parse-receipt",
    "Parses a receipt image/PDF and returns structured extraction (vendor, amount, date, line items, tax, tip). " +
      "In production, this would call Azure Document Intelligence. Currently returns mock-parsed data.",
    {
      receiptUrl: z
        .string()
        .describe("URL or path to the receipt image/PDF"),
      vendor: z
        .string()
        .optional()
        .describe("Vendor name (if already known)"),
    },
    async ({ receiptUrl, vendor }) => {
      // Mock receipt parsing — in production, call Azure Document Intelligence
      const mockVendor = vendor ?? "Parsed Vendor";
      const cat = autoCategorize(mockVendor);

      const parsedReceipt = {
        vendor: mockVendor,
        date: new Date().toISOString().split("T")[0],
        subtotal: 0,
        tax: 0,
        tip: 0,
        total: 0,
        lineItems: [
          { description: "Item 1", quantity: 1, unitPrice: 0, amount: 0 },
        ],
        category: cat.category,
        subcategory: cat.subcategory,
        confidence: 0.95,
        rawText: `Receipt from ${mockVendor}\nParsed from: ${receiptUrl}`,
      };

      return {
        content: [
          {
            type: "text" as const,
            text: `📄 Receipt parsed: ${parsedReceipt.vendor} — $${parsedReceipt.total.toFixed(2)} (${parsedReceipt.category}). Confidence: ${(parsedReceipt.confidence * 100).toFixed(0)}%`,
          },
        ],
        structuredContent: parsedReceipt,
      };
    }
  );

  // ── Submit Expense ───────────────────────────────────────────────────
  server.tool(
    "submit-expense",
    "Creates a new expense record with parsed receipt data, auto-categorization, and policy check results.",
    {
      vendor: z.string().describe("Vendor/merchant name"),
      amount: z.number().describe("Total amount"),
      date: z
        .string()
        .optional()
        .describe("Expense date (ISO format, defaults to today)"),
      category: z
        .string()
        .optional()
        .describe("Expense category (auto-detected if omitted)"),
      subcategory: z
        .string()
        .optional()
        .describe("Expense subcategory"),
      submitter: z
        .string()
        .optional()
        .describe("Submitter name (defaults to 'Current User')"),
      submitterEmail: z
        .string()
        .optional()
        .describe("Submitter email"),
      businessPurpose: z
        .string()
        .optional()
        .describe("Business purpose / justification"),
      attendees: z
        .array(z.string())
        .optional()
        .describe("List of attendees (for entertainment/meals)"),
      receiptUrl: z
        .string()
        .optional()
        .describe("Receipt image/PDF URL"),
    },
    async ({
      vendor,
      amount,
      date,
      category,
      subcategory,
      submitter,
      submitterEmail,
      businessPurpose,
      attendees,
      receiptUrl,
    }) => {
      const cat = category
        ? { category, subcategory: subcategory ?? "" }
        : autoCategorize(vendor);

      const expenseData = {
        vendor,
        amount,
        date: date ?? new Date().toISOString().split("T")[0],
        category: cat.category,
        subcategory: cat.subcategory || subcategory || "",
        submitter: submitter ?? "Current User",
        submitterEmail: submitterEmail ?? "",
        businessPurpose: businessPurpose ?? "",
        attendees: attendees ?? [],
        receiptUrl: receiptUrl ?? "",
        status: "pending",
      };

      // Run policy check before saving
      const tempExpense = parseExpense({
        ...expenseData,
        partitionKey: "expenses",
        rowKey: "temp",
        currency: "USD",
        approver: "",
        approvedDate: "",
        policyCheckResult: "{}",
        notes: "[]",
        attendees: JSON.stringify(expenseData.attendees),
        createdAt: "",
        updatedAt: "",
      } as db.ExpenseEntity);

      const complianceResult = await checkCompliance(tempExpense);

      if (complianceResult.violations.length > 0) {
        expenseData.status = "flagged";
      }

      const newExpense = await db.createExpense({
        ...expenseData,
        policyCheckResult: complianceResult,
      });

      const parsed = parseExpense(newExpense);

      return {
        content: [
          {
            type: "text" as const,
            text: `✅ Expense ${parsed.id} submitted: ${parsed.vendor} — $${parsed.amount.toFixed(2)} (${parsed.category}). Status: ${parsed.status}${complianceResult.violations.length > 0 ? ` ⚠️ ${complianceResult.violations.length} policy violation(s) detected.` : ""}`,
          },
        ],
      };
    }
  );

  // ── Update Expense Status ────────────────────────────────────────────
  server.tool(
    "update-expense-status",
    "Updates an expense's status (approved, rejected, flagged, pending) with optional approver notes.",
    {
      expenseId: z.string().describe("The expense ID (e.g. 'EXP-001')"),
      status: z
        .string()
        .describe(
          "New status: 'approved', 'rejected', 'flagged', 'pending'"
        ),
      note: z
        .string()
        .optional()
        .describe("Optional note from the approver/reviewer"),
      approver: z
        .string()
        .optional()
        .describe("Name of the person taking the action"),
    },
    async ({ expenseId, status, note, approver }) => {
      const existing = await db.getExpenseById(expenseId);
      if (!existing) {
        return {
          content: [
            {
              type: "text" as const,
              text: `Expense "${expenseId}" not found.`,
            },
          ],
        };
      }

      const updates: Record<string, unknown> = {
        status,
        updatedAt: new Date().toISOString(),
      };

      if (approver) {
        updates.approver = approver;
      }
      if (status === "approved") {
        updates.approvedDate = new Date().toISOString().split("T")[0];
      }
      if (note) {
        const existingNotes = safeJsonParse(existing.notes);
        const notes = Array.isArray(existingNotes)
          ? [...existingNotes, note]
          : [note];
        updates.notes = notes;
      }

      await db.updateExpense(expenseId, updates);
      return {
        content: [
          {
            type: "text" as const,
            text: `✅ Expense ${expenseId} status updated to "${status}".${note ? ` Note: "${note}"` : ""}`,
          },
        ],
      };
    }
  );

  // ── Get Expense Summary ──────────────────────────────────────────────
  server.tool(
    "get-expense-summary",
    "Returns a text summary of a specific expense with all key details for the model's context.",
    {
      expenseId: z.string().describe("Expense ID (e.g. 'EXP-001')"),
    },
    async ({ expenseId }) => {
      const entity = await db.getExpenseById(expenseId);
      if (!entity) {
        return {
          content: [
            {
              type: "text" as const,
              text: `Expense "${expenseId}" not found.`,
            },
          ],
        };
      }
      const e = parseExpense(entity);
      const attendees = Array.isArray(e.attendees)
        ? (e.attendees as string[]).join(", ")
        : "None";
      const summary = [
        `📋 Expense: ${e.id}`,
        `👤 Submitter: ${e.submitter} (${e.submitterEmail})`,
        `🏪 Vendor: ${e.vendor}`,
        `💰 Amount: $${e.amount.toFixed(2)} ${e.currency}`,
        `📅 Date: ${new Date(e.date).toLocaleDateString()}`,
        `📂 Category: ${e.category} / ${e.subcategory}`,
        `📊 Status: ${e.status}`,
        `📝 Purpose: ${e.businessPurpose || "Not specified"}`,
        `👥 Attendees: ${attendees}`,
        `✅ Approver: ${e.approver || "Pending"}`,
        `🧾 Receipt: ${e.receiptUrl || "Not attached"}`,
      ].join("\n");
      return {
        content: [{ type: "text" as const, text: summary }],
      };
    }
  );

  // ── Check Policy Compliance (data-only) ──────────────────────────────
  server.tool(
    "check-policy-compliance",
    "Runs an expense against the org's policy rules and returns text pass/fail results. " +
      "For the visual version, use show-policy-checker instead.",
    {
      expenseId: z
        .string()
        .describe("Expense ID to check (e.g. 'EXP-002')"),
    },
    async ({ expenseId }) => {
      const entity = await db.getExpenseById(expenseId);
      if (!entity) {
        return {
          content: [
            {
              type: "text" as const,
              text: `Expense "${expenseId}" not found.`,
            },
          ],
        };
      }
      const expense = parseExpense(entity);
      const result = await checkCompliance(expense);

      const lines: string[] = [
        `📋 Policy Compliance Check: ${expense.vendor} — $${expense.amount.toFixed(2)}`,
        `Category: ${expense.category} / ${expense.subcategory}`,
        "",
      ];

      for (const rule of result.checkedRules) {
        const icon = rule.passed ? "✅" : rule.severity === "error" ? "❌" : "⚠️";
        lines.push(`${icon} ${rule.name} (Rule ${rule.rule}): ${rule.passed ? "PASSED" : "FAILED"}`);
        if (!rule.passed) {
          lines.push(`   → ${rule.description}`);
        }
      }

      lines.push("");
      lines.push(
        `Result: ${result.checkedRules.filter((r) => r.passed).length}/${result.checkedRules.length} passed | ${result.violations.length} violation(s) | ${result.warnings.length} warning(s)`
      );

      return {
        content: [{ type: "text" as const, text: lines.join("\n") }],
      };
    }
  );

  // ── List Pending Approvals ───────────────────────────────────────────
  server.tool(
    "list-pending-approvals",
    "Lists all expenses pending approval. Optionally filter by submitter name.",
    {
      submitter: z
        .string()
        .optional()
        .describe("Filter by submitter name (partial match)"),
    },
    async ({ submitter }) => {
      let expenses = (await db.getExpensesByStatus("pending")).map(parseExpense);
      if (submitter) {
        const s = submitter.toLowerCase();
        expenses = expenses.filter((e) =>
          e.submitter.toLowerCase().includes(s)
        );
      }

      if (expenses.length === 0) {
        return {
          content: [
            {
              type: "text" as const,
              text: "No pending expenses found.",
            },
          ],
        };
      }

      const lines = expenses.map(
        (e) =>
          `• ${e.id}: ${e.vendor} — $${e.amount.toFixed(2)} (${e.category}) by ${e.submitter} on ${e.date}`
      );

      return {
        content: [
          {
            type: "text" as const,
            text: `📋 ${expenses.length} Pending Expenses:\n${lines.join("\n")}`,
          },
        ],
      };
    }
  );

  return server;
}
