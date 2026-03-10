import React from "react";
import { createRoot } from "react-dom/client";
import { FluentProvider, webLightTheme, webDarkTheme } from "@fluentui/react-components";
import { McpAppProvider, useMcpTheme } from "../hooks/useMcpApp";
import { PolicyChecker } from "./PolicyChecker";

function ThemedApp() {
  const theme = useMcpTheme();
  return (
    <FluentProvider theme={theme === "dark" ? webDarkTheme : webLightTheme}>
      <PolicyChecker />
    </FluentProvider>
  );
}

function App() {
  return (
    <McpAppProvider name="Policy Checker">
      <ThemedApp />
    </McpAppProvider>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
