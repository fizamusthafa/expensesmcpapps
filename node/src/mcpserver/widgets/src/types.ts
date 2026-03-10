// ── Shared type definitions for Expense Intelligence widgets ───────────

export interface Expense {
  id: string;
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
  attendees: string[];
  approver: string;
  approvedDate: string;
  policyCheckResult: PolicyCheckResult;
  notes: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PolicyRule {
  id: string;
  code: string;
  category: string;
  name: string;
  description: string;
  threshold: number;
  action: string;
  severity: string;
  requiredFields: string[];
}

export interface CheckedRule {
  rule: string;
  name: string;
  passed: boolean;
  description: string;
  severity: string;
}

export interface PolicyViolation {
  rule: string;
  description: string;
  severity: string;
  action: string;
}

export interface PolicyCheckResult {
  passed: boolean;
  violations: PolicyViolation[];
  warnings: PolicyViolation[];
  checkedRules: CheckedRule[];
}

// ── Widget data payloads (from structuredContent) ──────────────────────
export interface ExpenseDashboardData {
  expenses: Expense[];
  policies: PolicyRule[];
}

export interface ReceiptDetailData {
  expense: Expense;
  complianceResult: PolicyCheckResult;
  policies: PolicyRule[];
}

export interface PolicyCheckerData {
  expense: Expense;
  complianceResult: PolicyCheckResult;
  policies: PolicyRule[];
}

export interface ApprovalFormData {
  expense: Expense;
  complianceResult: PolicyCheckResult;
}
