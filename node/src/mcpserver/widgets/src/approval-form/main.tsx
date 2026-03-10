import React from "react";
import { createRoot } from "react-dom/client";
import { FluentProvider, webLightTheme } from "@fluentui/react-components";
import { McpAppProvider } from "../hooks/useMcpApp";
import { ApprovalForm } from "./ApprovalForm";

const root = createRoot(document.getElementById("root")!);
root.render(
  <McpAppProvider>
    <FluentProvider theme={webLightTheme}>
      <ApprovalForm />
    </FluentProvider>
  </McpAppProvider>
);
