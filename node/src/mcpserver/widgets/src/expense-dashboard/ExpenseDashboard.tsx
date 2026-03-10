import React, { useState, useMemo } from "react";
import {
  Text,
  Badge,
  Input,
  Dropdown,
  Option,
  Card,
  CardHeader,
  Button,
  Divider,
  tokens,
  makeStyles,
} from "@fluentui/react-components";
import {
  MoneyRegular,
  ClockRegular,
  WarningRegular,
  CheckmarkCircleRegular,
  DismissCircleRegular,
  SearchRegular,
  FilterRegular,
} from "@fluentui/react-icons";
import { useMcpToolData, useMcpApp } from "../hooks/useMcpApp";
import { useThemeColors } from "../hooks/useThemeColors";
import type { ExpenseDashboardData, Expense } from "../types";

const useStyles = makeStyles({
  container: {
    padding: "16px",
    fontFamily: tokens.fontFamilyBase,
    minHeight: "100%",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "16px",
  },
  kpiRow: {
    display: "flex",
    gap: "12px",
    marginBottom: "16px",
    flexWrap: "wrap",
  },
  kpiCard: {
    flex: "1 1 140px",
    minWidth: "140px",
    padding: "16px",
    borderRadius: "8px",
    textAlign: "center",
  },
  kpiValue: {
    fontSize: "28px",
    fontWeight: "700",
    lineHeight: "1.2",
  },
  kpiLabel: {
    fontSize: "12px",
    marginTop: "4px",
  },
  filters: {
    display: "flex",
    gap: "8px",
    marginBottom: "16px",
    flexWrap: "wrap",
    alignItems: "center",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: "13px",
  },
  th: {
    textAlign: "left" as const,
    padding: "10px 12px",
    fontWeight: "600",
    fontSize: "12px",
    textTransform: "uppercase" as const,
    letterSpacing: "0.5px",
    borderBottom: "2px solid",
    cursor: "pointer",
    userSelect: "none" as const,
  },
  td: {
    padding: "10px 12px",
    borderBottom: "1px solid",
    verticalAlign: "middle" as const,
  },
  tr: {
    cursor: "pointer",
    transition: "background 0.15s",
  },
  categoryDot: {
    display: "inline-block",
    width: "8px",
    height: "8px",
    borderRadius: "50%",
    marginRight: "6px",
  },
  categoryBreakdown: {
    display: "flex",
    gap: "12px",
    flexWrap: "wrap",
    marginBottom: "16px",
  },
  categoryChip: {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    padding: "4px 10px",
    borderRadius: "16px",
    fontSize: "12px",
  },
});

const CATEGORY_COLORS: Record<string, string> = {
  Travel: "#0078d4",
  Meals: "#e74856",
  Transportation: "#00b294",
  Lodging: "#8764b8",
  Supplies: "#ff8c00",
  Training: "#00b7c3",
  Gifts: "#e3008c",
  Uncategorized: "#8b919a",
};

const STATUS_ICONS: Record<string, React.ReactNode> = {
  approved: <CheckmarkCircleRegular style={{ color: "#0e8a16" }} />,
  pending: <ClockRegular style={{ color: "#d4820c" }} />,
  flagged: <WarningRegular style={{ color: "#c93c37" }} />,
  rejected: <DismissCircleRegular style={{ color: "#c93c37" }} />,
};

export function ExpenseDashboard() {
  const data = useMcpToolData<ExpenseDashboardData>();
  const { app } = useMcpApp();
  const colors = useThemeColors();
  const styles = useStyles();

  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortField, setSortField] = useState<keyof Expense>("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const expenses = data?.expenses ?? [];

  const filtered = useMemo(() => {
    let result = [...expenses];
    if (statusFilter !== "all") {
      result = result.filter((e) => e.status === statusFilter);
    }
    if (categoryFilter !== "all") {
      result = result.filter((e) => e.category === categoryFilter);
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (e) =>
          e.vendor.toLowerCase().includes(q) ||
          e.submitter.toLowerCase().includes(q) ||
          e.id.toLowerCase().includes(q) ||
          e.businessPurpose.toLowerCase().includes(q)
      );
    }
    result.sort((a, b) => {
      const aVal = a[sortField];
      const bVal = b[sortField];
      if (typeof aVal === "number" && typeof bVal === "number") {
        return sortDir === "asc" ? aVal - bVal : bVal - aVal;
      }
      const aStr = String(aVal ?? "");
      const bStr = String(bVal ?? "");
      return sortDir === "asc" ? aStr.localeCompare(bStr) : bStr.localeCompare(aStr);
    });
    return result;
  }, [expenses, statusFilter, categoryFilter, searchQuery, sortField, sortDir]);

  // KPI calculations
  const totalSpend = expenses.reduce((sum, e) => sum + e.amount, 0);
  const pendingCount = expenses.filter((e) => e.status === "pending").length;
  const flaggedCount = expenses.filter((e) => e.status === "flagged").length;
  const approvedCount = expenses.filter((e) => e.status === "approved").length;

  // Category breakdown
  const categoryTotals = expenses.reduce<Record<string, number>>((acc, e) => {
    acc[e.category] = (acc[e.category] ?? 0) + e.amount;
    return acc;
  }, {});

  const categories = [...new Set(expenses.map((e) => e.category))];

  const handleSort = (field: keyof Expense) => {
    if (sortField === field) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDir("desc");
    }
  };

  const handleRowClick = (expense: Expense) => {
    if (app) {
      app.callTool("show-receipt-detail", { expenseId: expense.id });
    }
  };

  if (!data) {
    return (
      <div className={styles.container} style={{ color: colors.textSecondary }}>
        <Text>Loading expense data…</Text>
      </div>
    );
  }

  return (
    <div className={styles.container} style={{ background: colors.background, color: colors.text }}>
      {/* Header */}
      <div className={styles.header}>
        <Text size={600} weight="bold">
          Expense Dashboard
        </Text>
        <Text size={200} style={{ color: colors.textSecondary }}>
          {expenses.length} total expenses
        </Text>
      </div>

      {/* KPI Cards */}
      <div className={styles.kpiRow}>
        <div
          className={styles.kpiCard}
          style={{ background: colors.primarySubtle, boxShadow: colors.shadowCard }}
        >
          <MoneyRegular style={{ fontSize: 20, color: colors.primary }} />
          <div className={styles.kpiValue} style={{ color: colors.primary }}>
            ${totalSpend.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          </div>
          <div className={styles.kpiLabel} style={{ color: colors.textSecondary }}>
            Total Spend
          </div>
        </div>
        <div
          className={styles.kpiCard}
          style={{ background: colors.warningSubtle, boxShadow: colors.shadowCard }}
        >
          <ClockRegular style={{ fontSize: 20, color: colors.warning }} />
          <div className={styles.kpiValue} style={{ color: colors.warning }}>
            {pendingCount}
          </div>
          <div className={styles.kpiLabel} style={{ color: colors.textSecondary }}>
            Pending
          </div>
        </div>
        <div
          className={styles.kpiCard}
          style={{ background: colors.errorSubtle, boxShadow: colors.shadowCard }}
        >
          <WarningRegular style={{ fontSize: 20, color: colors.error }} />
          <div className={styles.kpiValue} style={{ color: colors.error }}>
            {flaggedCount}
          </div>
          <div className={styles.kpiLabel} style={{ color: colors.textSecondary }}>
            Flagged
          </div>
        </div>
        <div
          className={styles.kpiCard}
          style={{ background: colors.successSubtle, boxShadow: colors.shadowCard }}
        >
          <CheckmarkCircleRegular style={{ fontSize: 20, color: colors.success }} />
          <div className={styles.kpiValue} style={{ color: colors.success }}>
            {approvedCount}
          </div>
          <div className={styles.kpiLabel} style={{ color: colors.textSecondary }}>
            Approved
          </div>
        </div>
      </div>

      {/* Category Breakdown */}
      <div className={styles.categoryBreakdown}>
        {Object.entries(categoryTotals)
          .sort(([, a], [, b]) => b - a)
          .map(([cat, total]) => (
            <div
              key={cat}
              className={styles.categoryChip}
              style={{
                background: colors.surface,
                border: `1px solid ${colors.borderSubtle}`,
                color: colors.text,
              }}
            >
              <span
                className={styles.categoryDot}
                style={{ background: CATEGORY_COLORS[cat] ?? colors.textTertiary }}
              />
              {cat}: ${total.toLocaleString()}
            </div>
          ))}
      </div>

      {/* Filters */}
      <div className={styles.filters}>
        <FilterRegular style={{ color: colors.textSecondary }} />
        <Dropdown
          placeholder="Status"
          value={statusFilter === "all" ? "All Statuses" : statusFilter.charAt(0).toUpperCase() + statusFilter.slice(1)}
          onOptionSelect={(_e, data) => setStatusFilter(data.optionValue ?? "all")}
          style={{ minWidth: 120 }}
        >
          <Option value="all">All Statuses</Option>
          <Option value="pending">Pending</Option>
          <Option value="approved">Approved</Option>
          <Option value="flagged">Flagged</Option>
          <Option value="rejected">Rejected</Option>
        </Dropdown>
        <Dropdown
          placeholder="Category"
          value={categoryFilter === "all" ? "All Categories" : categoryFilter}
          onOptionSelect={(_e, data) => setCategoryFilter(data.optionValue ?? "all")}
          style={{ minWidth: 140 }}
        >
          <Option value="all">All Categories</Option>
          {categories.map((c) => (
            <Option key={c} value={c}>
              {c}
            </Option>
          ))}
        </Dropdown>
        <Input
          contentBefore={<SearchRegular />}
          placeholder="Search vendor, person, ID…"
          value={searchQuery}
          onChange={(_e, data) => setSearchQuery(data.value)}
          style={{ minWidth: 200 }}
        />
      </div>

      <Divider style={{ marginBottom: 8 }} />

      {/* Expense Table */}
      <div style={{ overflowX: "auto" }}>
        <table className={styles.table}>
          <thead>
            <tr>
              {[
                { key: "date", label: "Date" },
                { key: "vendor", label: "Vendor" },
                { key: "submitter", label: "Submitter" },
                { key: "amount", label: "Amount" },
                { key: "category", label: "Category" },
                { key: "status", label: "Status" },
              ].map(({ key, label }) => (
                <th
                  key={key}
                  className={styles.th}
                  style={{ borderColor: colors.border, color: colors.textSecondary }}
                  onClick={() => handleSort(key as keyof Expense)}
                >
                  {label}
                  {sortField === key ? (sortDir === "asc" ? " ↑" : " ↓") : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((expense) => (
              <tr
                key={expense.id}
                className={styles.tr}
                onClick={() => handleRowClick(expense)}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.background = colors.surfaceHover)
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.background = "transparent")
                }
              >
                <td className={styles.td} style={{ borderColor: colors.borderSubtle }}>
                  {new Date(expense.date).toLocaleDateString("en-US", {
                    month: "2-digit",
                    day: "2-digit",
                    year: "numeric",
                  })}
                </td>
                <td className={styles.td} style={{ borderColor: colors.borderSubtle, fontWeight: 500 }}>
                  {expense.vendor}
                </td>
                <td className={styles.td} style={{ borderColor: colors.borderSubtle, color: colors.textSecondary }}>
                  {expense.submitter}
                </td>
                <td className={styles.td} style={{ borderColor: colors.borderSubtle, fontWeight: 600 }}>
                  ${expense.amount.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </td>
                <td className={styles.td} style={{ borderColor: colors.borderSubtle }}>
                  <span
                    className={styles.categoryDot}
                    style={{
                      background: CATEGORY_COLORS[expense.category] ?? colors.textTertiary,
                    }}
                  />
                  {expense.category}
                </td>
                <td className={styles.td} style={{ borderColor: colors.borderSubtle }}>
                  <Badge
                    appearance="filled"
                    color={
                      expense.status === "approved"
                        ? "success"
                        : expense.status === "pending"
                        ? "warning"
                        : expense.status === "flagged"
                        ? "danger"
                        : expense.status === "rejected"
                        ? "danger"
                        : "informative"
                    }
                    icon={STATUS_ICONS[expense.status]}
                  >
                    {expense.status.charAt(0).toUpperCase() + expense.status.slice(1)}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filtered.length === 0 && (
        <div style={{ textAlign: "center", padding: 32, color: colors.textTertiary }}>
          <Text size={300}>No expenses match your filters.</Text>
        </div>
      )}
    </div>
  );
}
