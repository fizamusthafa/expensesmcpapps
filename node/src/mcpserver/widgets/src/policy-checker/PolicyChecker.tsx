import React, { useState } from "react";
import {
  Text,
  Badge,
  Button,
  Divider,
  Card,
  Accordion,
  AccordionItem,
  AccordionHeader,
  AccordionPanel,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  tokens,
  makeStyles,
} from "@fluentui/react-components";
import {
  CheckmarkCircleRegular,
  DismissCircleRegular,
  WarningRegular,
  InfoRegular,
  ShieldCheckmarkRegular,
  DocumentRegular,
  ArrowReplyRegular,
} from "@fluentui/react-icons";
import { useMcpToolData, useMcpApp } from "../hooks/useMcpApp";
import { useThemeColors } from "../hooks/useThemeColors";
import type { PolicyCheckerData } from "../types";

const useStyles = makeStyles({
  container: {
    padding: "16px",
    fontFamily: tokens.fontFamilyBase,
    minHeight: "100%",
  },
  header: {
    marginBottom: "16px",
  },
  summary: {
    display: "flex",
    gap: "12px",
    marginBottom: "16px",
    flexWrap: "wrap",
  },
  summaryCard: {
    padding: "12px 20px",
    borderRadius: "8px",
    textAlign: "center",
    minWidth: "100px",
  },
  ruleList: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    marginTop: "12px",
  },
  ruleItem: {
    display: "flex",
    alignItems: "flex-start",
    gap: "10px",
    padding: "12px",
    borderRadius: "8px",
    border: "1px solid",
  },
  ruleIcon: {
    fontSize: "20px",
    marginTop: "2px",
    flexShrink: 0,
  },
  ruleContent: {
    flex: 1,
  },
  actions: {
    display: "flex",
    gap: "8px",
    marginTop: "20px",
    flexWrap: "wrap",
  },
  scoreBar: {
    display: "flex",
    gap: "4px",
    marginTop: "8px",
  },
  scoreSegment: {
    height: "6px",
    flex: 1,
    borderRadius: "3px",
  },
});

export function PolicyChecker() {
  const data = useMcpToolData<PolicyCheckerData>();
  const { app } = useMcpApp();
  const colors = useThemeColors();
  const styles = useStyles();

  if (!data?.expense || !data?.complianceResult) {
    return (
      <div className={styles.container} style={{ color: colors.textSecondary }}>
        <Text>Loading compliance data…</Text>
      </div>
    );
  }

  const { expense, complianceResult } = data;
  const { checkedRules, violations, warnings } = complianceResult;
  const passedCount = checkedRules.filter((r) => r.passed).length;
  const totalCount = checkedRules.length;

  const handleRequestException = () => {
    if (app) {
      app.sendMessage(
        `I'd like to request a policy exception for expense ${expense.id} (${expense.vendor} — $${expense.amount.toFixed(2)}). ` +
          `Violations: ${violations.map((v) => v.rule).join(", ")}.`
      );
    }
  };

  const handleFixIssues = () => {
    if (app) {
      app.callTool("show-receipt-detail", { expenseId: expense.id });
    }
  };

  return (
    <div className={styles.container} style={{ background: colors.background, color: colors.text }}>
      {/* Header */}
      <div className={styles.header}>
        <Text size={600} weight="bold" block>
          <ShieldCheckmarkRegular style={{ marginRight: 6 }} />
          Policy Compliance Check
        </Text>
        <Text size={300} style={{ color: colors.textSecondary }}>
          {expense.vendor} — ${expense.amount.toFixed(2)} ({expense.category}/{expense.subcategory})
        </Text>
      </div>

      {/* Score Summary */}
      <div className={styles.summary}>
        <div
          className={styles.summaryCard}
          style={{
            background: complianceResult.passed ? colors.successSubtle : colors.errorSubtle,
            boxShadow: colors.shadowCard,
          }}
        >
          <Text size={500} weight="bold" style={{ color: complianceResult.passed ? colors.success : colors.error }}>
            {passedCount}/{totalCount}
          </Text>
          <Text size={200} block style={{ color: colors.textSecondary }}>
            Rules Passed
          </Text>
        </div>
        <div
          className={styles.summaryCard}
          style={{ background: violations.length > 0 ? colors.errorSubtle : colors.successSubtle, boxShadow: colors.shadowCard }}
        >
          <Text size={500} weight="bold" style={{ color: violations.length > 0 ? colors.error : colors.success }}>
            {violations.length}
          </Text>
          <Text size={200} block style={{ color: colors.textSecondary }}>
            Violations
          </Text>
        </div>
        <div
          className={styles.summaryCard}
          style={{ background: warnings.length > 0 ? colors.warningSubtle : colors.successSubtle, boxShadow: colors.shadowCard }}
        >
          <Text size={500} weight="bold" style={{ color: warnings.length > 0 ? colors.warning : colors.success }}>
            {warnings.length}
          </Text>
          <Text size={200} block style={{ color: colors.textSecondary }}>
            Warnings
          </Text>
        </div>
      </div>

      {/* Score Bar */}
      <div className={styles.scoreBar}>
        {checkedRules.map((rule, i) => (
          <div
            key={i}
            className={styles.scoreSegment}
            style={{
              background: rule.passed
                ? colors.success
                : rule.severity === "error"
                ? colors.error
                : colors.warning,
            }}
            title={`${rule.name}: ${rule.passed ? "Passed" : "Failed"}`}
          />
        ))}
      </div>

      <Divider style={{ margin: "16px 0" }} />

      {/* Rule Details */}
      <Text size={400} weight="semibold" block style={{ marginBottom: 8 }}>
        Checked Rules
      </Text>

      <div className={styles.ruleList}>
        {checkedRules.map((rule, i) => {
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
          const bgColor = rule.passed
            ? colors.successSubtle
            : rule.severity === "error"
            ? colors.errorSubtle
            : colors.warningSubtle;

          return (
            <div
              key={i}
              className={styles.ruleItem}
              style={{ background: bgColor, borderColor: colors.borderSubtle }}
            >
              <Icon className={styles.ruleIcon} style={{ color: iconColor }} />
              <div className={styles.ruleContent}>
                <Text weight="semibold" block>
                  {rule.name}{" "}
                  <Text size={200} style={{ color: colors.textTertiary }}>
                    (Rule {rule.rule})
                  </Text>
                </Text>
                <Text size={200} style={{ color: colors.textSecondary }}>
                  {rule.description}
                </Text>
                {!rule.passed && (
                  <div style={{ marginTop: 6 }}>
                    {violations
                      .filter((v) => v.rule === rule.rule)
                      .map((v, vi) => (
                        <Text key={vi} size={200} block style={{ color: colors.error }}>
                          → Action: {v.action}
                        </Text>
                      ))}
                    {warnings
                      .filter((w) => w.rule === rule.rule)
                      .map((w, wi) => (
                        <Text key={wi} size={200} block style={{ color: colors.warning }}>
                          → Action: {w.action}
                        </Text>
                      ))}
                  </div>
                )}
              </div>
              <Badge
                appearance="filled"
                color={rule.passed ? "success" : rule.severity === "error" ? "danger" : "warning"}
                size="small"
              >
                {rule.passed ? "Pass" : "Fail"}
              </Badge>
            </div>
          );
        })}
      </div>

      {/* Actions */}
      <div className={styles.actions}>
        {violations.length > 0 && (
          <Button appearance="primary" icon={<DocumentRegular />} onClick={handleRequestException}>
            Request Exception
          </Button>
        )}
        {(violations.length > 0 || warnings.length > 0) && (
          <Button appearance="secondary" icon={<ArrowReplyRegular />} onClick={handleFixIssues}>
            Fix Issues
          </Button>
        )}
      </div>
    </div>
  );
}
