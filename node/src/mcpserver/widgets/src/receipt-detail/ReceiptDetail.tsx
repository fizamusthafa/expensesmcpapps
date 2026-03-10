import React from "react";
import {
  Text,
  Badge,
  Button,
  Divider,
  Card,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  tokens,
  makeStyles,
} from "@fluentui/react-components";
import {
  ReceiptRegular,
  CheckmarkCircleRegular,
  WarningRegular,
  DismissCircleRegular,
  EditRegular,
  DeleteRegular,
  SendRegular,
  PersonRegular,
  CalendarRegular,
  MoneyRegular,
  TagRegular,
  DocumentRegular,
} from "@fluentui/react-icons";
import { useMcpToolData, useMcpApp } from "../hooks/useMcpApp";
import { useThemeColors } from "../hooks/useThemeColors";
import type { ReceiptDetailData } from "../types";

const useStyles = makeStyles({
  container: {
    padding: "16px",
    fontFamily: tokens.fontFamilyBase,
    minHeight: "100%",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: "16px",
  },
  layout: {
    display: "flex",
    gap: "24px",
    flexWrap: "wrap",
  },
  receiptImage: {
    flex: "1 1 200px",
    minWidth: "200px",
    maxWidth: "300px",
  },
  receiptPlaceholder: {
    width: "100%",
    height: "280px",
    borderRadius: "8px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
  },
  details: {
    flex: "2 1 300px",
    minWidth: "300px",
  },
  field: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "8px 0",
  },
  fieldLabel: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    fontSize: "13px",
    fontWeight: "500",
  },
  fieldValue: {
    fontSize: "14px",
    fontWeight: "600",
    textAlign: "right" as const,
  },
  attendeesList: {
    display: "flex",
    flexWrap: "wrap",
    gap: "4px",
    marginTop: "4px",
  },
  actions: {
    display: "flex",
    gap: "8px",
    marginTop: "16px",
    flexWrap: "wrap",
  },
  complianceSection: {
    marginTop: "16px",
  },
});

export function ReceiptDetail() {
  const data = useMcpToolData<ReceiptDetailData>();
  const { app } = useMcpApp();
  const colors = useThemeColors();
  const styles = useStyles();

  if (!data?.expense) {
    return (
      <div className={styles.container} style={{ color: colors.textSecondary }}>
        <Text>Loading receipt details…</Text>
      </div>
    );
  }

  const { expense, complianceResult } = data;
  const attendees = Array.isArray(expense.attendees) ? expense.attendees : [];
  const notes = Array.isArray(expense.notes) ? expense.notes : [];

  const handleSubmit = () => {
    if (app) {
      app.callTool("submit-expense", {
        vendor: expense.vendor,
        amount: expense.amount,
        date: expense.date,
        category: expense.category,
        subcategory: expense.subcategory,
        submitter: expense.submitter,
        businessPurpose: expense.businessPurpose,
        attendees: attendees,
        receiptUrl: expense.receiptUrl,
      });
    }
  };

  const handleCheckPolicy = () => {
    if (app) {
      app.callTool("show-policy-checker", { expenseId: expense.id });
    }
  };

  return (
    <div className={styles.container} style={{ background: colors.background, color: colors.text }}>
      {/* Header */}
      <div className={styles.header}>
        <div>
          <Text size={600} weight="bold" block>
            <ReceiptRegular style={{ marginRight: 6 }} />
            {expense.vendor}
          </Text>
          <Text size={200} style={{ color: colors.textSecondary }}>
            {expense.id} · {new Date(expense.date).toLocaleDateString("en-US", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </Text>
        </div>
        <Badge
          appearance="filled"
          size="large"
          color={
            expense.status === "approved"
              ? "success"
              : expense.status === "pending"
              ? "warning"
              : "danger"
          }
        >
          {expense.status.charAt(0).toUpperCase() + expense.status.slice(1)}
        </Badge>
      </div>

      <div className={styles.layout}>
        {/* Receipt Image Placeholder */}
        <div className={styles.receiptImage}>
          <div
            className={styles.receiptPlaceholder}
            style={{
              background: colors.surface,
              border: `2px dashed ${colors.border}`,
            }}
          >
            <DocumentRegular style={{ fontSize: 48, color: colors.textTertiary }} />
            <Text size={200} style={{ color: colors.textTertiary }}>
              Receipt Image
            </Text>
            <Text size={100} style={{ color: colors.textTertiary }}>
              {expense.receiptUrl || "No receipt attached"}
            </Text>
          </div>
        </div>

        {/* Details */}
        <div className={styles.details}>
          <Card style={{ background: colors.surface, boxShadow: colors.shadowCard }}>
            <div style={{ padding: "16px" }}>
              {/* Vendor */}
              <div className={styles.field}>
                <span className={styles.fieldLabel} style={{ color: colors.textSecondary }}>
                  <TagRegular /> Vendor
                </span>
                <span className={styles.fieldValue}>{expense.vendor}</span>
              </div>
              <Divider />

              {/* Date */}
              <div className={styles.field}>
                <span className={styles.fieldLabel} style={{ color: colors.textSecondary }}>
                  <CalendarRegular /> Date
                </span>
                <span className={styles.fieldValue}>
                  {new Date(expense.date).toLocaleDateString()}
                </span>
              </div>
              <Divider />

              {/* Amount */}
              <div className={styles.field}>
                <span className={styles.fieldLabel} style={{ color: colors.textSecondary }}>
                  <MoneyRegular /> Total Amount
                </span>
                <span className={styles.fieldValue} style={{ color: colors.primary, fontSize: "18px" }}>
                  ${expense.amount.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>
              <Divider />

              {/* Category */}
              <div className={styles.field}>
                <span className={styles.fieldLabel} style={{ color: colors.textSecondary }}>
                  Category
                </span>
                <span className={styles.fieldValue}>
                  {expense.category} / {expense.subcategory}
                </span>
              </div>
              <Divider />

              {/* Submitter */}
              <div className={styles.field}>
                <span className={styles.fieldLabel} style={{ color: colors.textSecondary }}>
                  <PersonRegular /> Submitter
                </span>
                <span className={styles.fieldValue}>{expense.submitter}</span>
              </div>
              <Divider />

              {/* Business Purpose */}
              <div style={{ padding: "8px 0" }}>
                <Text size={200} weight="semibold" style={{ color: colors.textSecondary }}>
                  Business Purpose
                </Text>
                <Text block size={300} style={{ marginTop: 4 }}>
                  {expense.businessPurpose || "Not specified"}
                </Text>
              </div>

              {/* Attendees */}
              {attendees.length > 0 && (
                <>
                  <Divider />
                  <div style={{ padding: "8px 0" }}>
                    <Text size={200} weight="semibold" style={{ color: colors.textSecondary }}>
                      Attendees
                    </Text>
                    <div className={styles.attendeesList}>
                      {attendees.map((a, i) => (
                        <Badge key={i} appearance="outline" size="medium">
                          <PersonRegular style={{ marginRight: 2 }} />
                          {a}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* Notes */}
              {notes.length > 0 && (
                <>
                  <Divider />
                  <div style={{ padding: "8px 0" }}>
                    <Text size={200} weight="semibold" style={{ color: colors.textSecondary }}>
                      Notes
                    </Text>
                    {notes.map((n, i) => (
                      <Text key={i} block size={200} style={{ marginTop: 2, color: colors.textSecondary }}>
                        • {n}
                      </Text>
                    ))}
                  </div>
                </>
              )}
            </div>
          </Card>

          {/* Compliance Alerts */}
          {complianceResult && (
            <div className={styles.complianceSection}>
              {complianceResult.violations.map((v, i) => (
                <MessageBar key={`v-${i}`} intent="error" style={{ marginBottom: 8 }}>
                  <MessageBarBody>
                    <MessageBarTitle>
                      <DismissCircleRegular /> Policy Violation — Rule {v.rule}
                    </MessageBarTitle>
                    {v.description}
                    <br />
                    <Text size={200} style={{ color: colors.textSecondary }}>
                      Action: {v.action}
                    </Text>
                  </MessageBarBody>
                </MessageBar>
              ))}
              {complianceResult.warnings.map((w, i) => (
                <MessageBar key={`w-${i}`} intent="warning" style={{ marginBottom: 8 }}>
                  <MessageBarBody>
                    <MessageBarTitle>
                      <WarningRegular /> Warning — Rule {w.rule}
                    </MessageBarTitle>
                    {w.description}
                  </MessageBarBody>
                </MessageBar>
              ))}
              {complianceResult.violations.length === 0 &&
                complianceResult.warnings.length === 0 && (
                  <MessageBar intent="success">
                    <MessageBarBody>
                      <MessageBarTitle>
                        <CheckmarkCircleRegular /> All Compliance Checks Passed
                      </MessageBarTitle>
                      This expense meets all policy requirements.
                    </MessageBarBody>
                  </MessageBar>
                )}
            </div>
          )}

          {/* Actions */}
          <div className={styles.actions}>
            <Button
              appearance="primary"
              icon={<SendRegular />}
              onClick={handleSubmit}
            >
              Submit
            </Button>
            <Button
              appearance="secondary"
              icon={<WarningRegular />}
              onClick={handleCheckPolicy}
            >
              Check Policy
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
