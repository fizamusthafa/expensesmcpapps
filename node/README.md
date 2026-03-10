# Expense & Receipt Intelligence — MCP App for M365 Copilot

An interactive MCP (Model Context Protocol) app that adds expense management capabilities to Microsoft 365 Copilot through a declarative agent with rich UI widgets rendered inline in the chat.

## Features

- **Expense Dashboard** — KPI cards, category breakdowns, filterable/sortable expense tables
- **Receipt Detail** — Full receipt view with vendor, amount, line items, compliance status
- **Policy Checker** — Visual pass/fail compliance check against organizational expense policies
- **Approval Form** — Interactive approve/reject/return workflow for managers
- **Receipt Parsing** — Mock Azure Document Intelligence integration for receipt extraction
- **Auto-Categorization** — Vendor-based category detection
- **Policy Engine** — JSON-driven rule engine with configurable thresholds and actions

## Architecture

```
appPackage/           ← M365 Agents manifest (declarativeAgent + ai-plugin)
src/mcpserver/
  server/src/
    index.ts          ← Express + StreamableHTTP MCP transport
    mcp-server.ts     ← 4 UI tools + 6 data tools + policy engine
    db.ts             ← Azure Table Storage CRUD layer
    seed.ts           ← Seeds tables from JSON files
  widgets/src/
    expense-dashboard/ ← React + Fluent UI v9 dashboard widget
    receipt-detail/    ← Receipt detail widget
    policy-checker/    ← Compliance checker widget
    approval-form/     ← Approval workflow widget
    hooks/             ← Shared MCP App hooks (useMcpApp, useThemeColors)
    types.ts           ← Shared TypeScript types
  db/                  ← Seed data (expenses.json, policies.json, users.json)
  assets/              ← Built single-file HTML widgets (generated)
```

## Prerequisites

- **Node.js** ≥ 18
- **Microsoft 365 Agents Toolkit** (ATK) v5+ — VS Code extension
- **Azurite** — Local Azure Table Storage emulator (installed as devDependency)
- **M365 Copilot license** — For testing in Microsoft 365 Copilot

## Quick Start

### 1. Install Dependencies

```bash
cd src/mcpserver
npm run install:all
```

### 2. Configure Environment

```bash
cp src/mcpserver/.env.sample src/mcpserver/.env
```

The default `.env` uses Azurite local storage on port 10002:
```
AZURE_STORAGE_CONNECTION_STRING=DefaultEndpointsProtocol=http;AccountName=devstoreaccount1;AccountKey=Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==;TableEndpoint=http://127.0.0.1:10002/devstoreaccount1;
PORT=3001
```

### 3. Start Azurite & Seed Data

```bash
# Terminal 1 — Start Azurite table storage
npm run start:azurite

# Terminal 2 — Seed sample data
npm run seed
```

### 4. Build Widgets

```bash
npm run build:widgets
```

This compiles each widget into a single-file HTML and places them in `assets/`.

### 5. Start MCP Server

```bash
# Development (hot-reload)
npm run dev:server

# Production
npm run start:server
```

The server runs at `http://localhost:3001` with the MCP endpoint at `/mcp`.

### 6. Test with MCP Inspector

```bash
npm run inspector
```

### 7. Deploy to M365 Copilot

1. Open the project in VS Code with the Agents Toolkit extension
2. Update `appPackage/ai-plugin.json` → set the `spec.url` to your dev tunnel URL (e.g. `https://xxxxx.devtunnels.ms/mcp`)
3. Use ATK: **Provision** → **Publish** to deploy the declarative agent
4. Open M365 Copilot and select the "Expense Intelligence" agent

## Tools Reference

### UI Tools (render widgets)

| Tool | Description | Widget |
|------|-------------|--------|
| `show-expense-dashboard` | Dashboard with KPIs, filters, expense table | expense-dashboard |
| `show-receipt-detail` | Receipt detail view with compliance | receipt-detail |
| `show-policy-checker` | Policy compliance pass/fail results | policy-checker |
| `show-approval-form` | Manager approval/reject form | approval-form |

### Data Tools

| Tool | Description |
|------|-------------|
| `parse-receipt` | Mock receipt OCR extraction |
| `submit-expense` | Create expense with auto-categorization |
| `update-expense-status` | Update expense status (approve/reject/flag) |
| `get-expense-summary` | Text summary of an expense |
| `check-policy-compliance` | Text-based policy check |
| `list-pending-approvals` | List all pending expenses |

## Seed Data

- **10 expenses** across multiple submitters, categories, and statuses
- **8 policy rules** covering meal caps, per-diem limits, transportation, entertainment, gifts, airfare class, and receipt requirements
- **5 users** with roles (employee, manager, finance) and manager relationships

## Development

### Widget Development

Widgets use React 18 + Fluent UI v9, bundled as single-file HTML via Vite + vite-plugin-singlefile.

```bash
cd src/mcpserver/widgets
npx vite dev    # For individual widget dev (configure vite manually)
```

### Adding a New Tool

1. Add the tool definition in `mcp-server.ts` (use `registerAppTool` for UI tools, `server.tool` for data-only)
2. Register the UI resource if it has a widget
3. Add the function entry to `appPackage/ai-plugin.json`
4. Build and re-provision

## License

MIT
