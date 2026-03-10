import React, { useState } from "react";
import {
  Text,
  Badge,
  Button,
  Textarea,
  Divider,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  RadioGroup,
  Radio,
  Spinner,
  tokens,
  makeStyles,
} from "@fluentui/react-components";
import {
  CheckmarkCircleRegular,
  DismissCircleRegular,
  WarningRegular,
  PersonRegular,
  CalendarRegular,
  MoneyRegular,
  TagRegular,
  ShieldCheckmarkRegular,
} from "@fluentui/react-icons";
import { useMcpToolData, useMcpApp } from "../hooks/useMcpApp";
import { useThemeColors } from "../hooks/useThemeColors";
import type { ApprovalFormData } from "../types";

const useStyles = makeStyles({
  container: {
    padding: "16px",
    fontFamily: tokens.fontFamilyBase,
    minHeight: "100%",
  },
  section: {
    marginBottom: "16px",
  },
  detailGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "10px",
    marginTop: "10px",
  },
  detailItem: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  complianceCard: {
    padding: "12px",
    borderRadius: "8px",
    marginTop: "10px",
  },
  ruleRow: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "6px 0",
  },
  actions: {
    display: "flex",
    gap: "8px",
    marginTop: "16px",
    flexWrap: "wrap",
  },
  statusBanner: {
    marginTop: "16px",
  },
});

export function ApprovalForm() {
  const data = useMcpToolData<ApprovalFormData>();
  const { app } = useMcpApp();
  const colors = useThemeColors();
  const styles = useStyles();

  const [decision, setDecision] = useState<string>("approve");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<string | null>(null);

  if (!data?.expense) {
    return (
      <div className={styles.container} style={{ color: colors.textSecondary }}>
        <Text>Loading approval form…</Text>
      </div>
    );
  }

  const { expense, complianceResult } = data;

  const handleSubmit = async () => {
    if (!app) return;
    setSubmitting(true);
    try {
      const statusMap: Record<string, string> = {
        approve: "approved",
        reject: "rejected",
        return: "returned",
      };
      await app.callTool("update-expense-status", {
        expenseId: expense.id,
        newStatus: statusMap[decision],
        notes: notes || undefined,
      });
      setSubmitted(statusMap[decision]);
    } catch (err) {
      console.error("Failed to update status", err);
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    const labelMap: Record<string, string> = {
      approved: "Approved",
      rejected: "Rejected",
      returned: "Returned for Changes",
    };
    const intentMap: Record<string, "success" | "error" | "warning"> = {
      approved: "success",
      rejected: "error",
      returned: "warning",
    };
    return (
      <div className={styles.container} style={{ background: colors.background, color: colors.text }}>
        <MessageBar intent={intentMap[submitted]}>
          <MessageBarBody>
            <MessageBarTitle>Decision Recorded</MessageBarTitle>
            Expense {expense.id} has been <strong>{labelMap[submitted]}</strong>.
            {notes && (
              <>
                <br />
                Notes: {notes}
              </>
            )}
          </MessageBarBody>
        </MessageBar>
      </div>
    );
  }

  return (
    <div className={styles.container} style={{ background: colors.background, color: colors.text }}>
      {/* Header */}
      <div className={styles.section}>
        <Text size={600} weight="bold" block>
          Expense Approval
        </Text>
        <Text size={300} style={{ color: colors.textSecondary }}>
          Review and approve/reject expense {expense.id}
        </Text>
      </div>

      {/* Expense Details */}
      <div className={styles.section}>
        <Text size={400} weight="semibold" block>
          Expense Details
        </Text>
        <div className={styles.detailGrid}>
          <div className={styles.detailItem}>
            <TagRegular style={{ color: colors.brand }} />
            <div>
              <Text size={200} style={{ color: colors.textSecondary }} block>
                Vendor
              </Text>
              <Text weight="semibold">{expense.vendor}</Text>
            </div>
          </div>
          <div className={styles.detailItem}>
            <MoneyRegular style={{ color: colors.brand }} />
            <div>
              <Text size={200} style={{ color: colors.textSecondary }} block>
                Amount
              </Text>
              <Text weight="semibold">${expense.amount.toFixed(2)}</Text>
            </div>
          </div>
          <div className={styles.detailItem}>
            <CalendarRegular style={{ color: colors.brand }} />
            <div>
              <Text size={200} style={{ color: colors.textSecondary }} block>
                Date
              </Text>
              <Text weight="semibold">{expense.date}</Text>
            </div>
          </div>
          <div className={styles.detailItem}>
            <PersonRegular style={{ color: colors.brand }} />
            <div>
              <Text size={200} style={{ color: colors.textSecondary }} block>
                Submitter
              </Text>
              <Text weight="semibold">{expense.submitter}</Text>
            </div>
          </div>
        </div>
        {expense.purpose && (
          <div style={{ marginTop: 8 }}>
            <Text size={200} style={{ color: colors.textSecondary }}>
              Purpose:{" "}
            </Text>
            <Text>{expense.purpose}</Text>
          </div>
        )}
      </div>

      <Divider />

      {/* Compliance Summary */}
      {complianceResult && (
        <div className={styles.section} style={{ marginTop: 12 }}>
          <Text size={400} weight="semibold" block>
            <ShieldCheckmarkRegular style={{ marginRight: 6 }} />
            Compliance Check
          </Text>
          <div
            className={styles.complianceCard}
            style={{
              background: complianceResult.passed ? colors.successSubtle : colors.errorSubtle,
            }}
          >
            <Badge
              appearance="filled"
              color={complianceResult.passed ? "success" : "danger"}
              size="medium"
            >
              {complianceResult.passed ? "Compliant" : "Non-Compliant"}
            </Badge>
            <div style={{ marginTop: 8 }}>
              {complianceResult.checkedRules.map((rule, i) => {
                const Icon = rule.passed
                  ? CheckmarkCircleRegular
                  : rule.severity === "error"
                  ? DismissCircleRegular
                  : WarningRegular;
                const iconColor = rule.passed
                  ? colors.success
                  : rule.severity === "error"
                  ? colors.error
                  : colors.warning;
                return (
                  <div key={i} className={styles.ruleRow}>
                    <Icon style={{ color: iconColor, fontSize: 16 }} />
                    <Text size={200}>
                      {rule.name}{" "}
                      <Text size={200} style={{ color: colors.textTertiary }}>
                        — {rule.passed ? "Passed" : rule.description}
                      </Text>
                    </Text>
                  </div>
                );
              })}
            </div>
            {complianceResult.violations.length > 0 && (
              <MessageBar intent="error" style={{ marginTop: 8 }}>
                <MessageBarBody>
                  {complianceResult.violations.length} violation(s) found.{" "}
                  {complianceResult.violations.map((v) => v.action).join(". ")}.
                </MessageBarBody>
              </MessageBar>
            )}
            {complianceResult.warnings.length > 0 && (
              <MessageBar intent="warning" style={{ marginTop: 4 }}>
                <MessageBarBody>
                  {complianceResult.warnings.length} warning(s).{" "}
                  {complianceResult.warnings.map((w) => w.action).join(". ")}.
                </MessageBarBody>
              </MessageBar>
            )}
          </div>
        </div>
      )}

      <Divider />

      {/* Decision */}
      <div className={styles.section} style={{ marginTop: 12 }}>
        <Text size={400} weight="semibold" block style={{ marginBottom: 8 }}>
          Decision
        </Text>
        <RadioGroup value={decision} onChange={(_, d) => setDecision(d.value)}>
          <Radio value="approve" label="Approve — Confirm expense is valid and compliant" />
          <Radio value="reject" label="Reject — Deny this expense claim" />
          <Radio value="return" label="Return — Send back for corrections" />
        </RadioGroup>
      </div>

      {/* Notes */}
      <div className={styles.section}>
        <Text size={300} weight="semibold" block style={{ marginBottom: 4 }}>
          Manager Notes (optional)
        </Text>
        <Textarea
          placeholder="Add any notes or feedback for the submitter…"
          value={notes}
          onChange={(_, d) => setNotes(d.value)}
          resize="vertical"
          style={{ width: "100%", minHeight: 80 }}
        />
      </div>

      {/* Action Buttons */}
      <div className={styles.actions}>
        <Button
          appearance="primary"
          onClick={handleSubmit}
          disabled={submitting}
          icon={submitting ? <Spinner size="tiny" /> : undefined}
        >
          {submitting
            ? "Submitting…"
            : decision === "approve"
            ? "Approve Expense"
            : decision === "reject"
            ? "Reject Expense"
            : "Return for Changes"}
        </Button>
      </div>
    </div>
  );
}
