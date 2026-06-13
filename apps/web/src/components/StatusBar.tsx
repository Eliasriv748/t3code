import { useParams } from "@tanstack/react-router";
import type { OrchestrationThreadActivity } from "@t3tools/contracts";

import {
  type ContextWindowSnapshot,
  deriveLatestContextWindowSnapshot,
  formatContextWindowTokens,
} from "~/lib/contextWindow";
import { useStore } from "~/store";
import { resolveThreadRouteTarget } from "~/threadRoutes";

// ─── Cost estimation ──────────────────────────────────────────────────────────

interface ModelRates {
  input: number; // $ per million input tokens
  output: number; // $ per million output tokens
  cache: number; // $ per million cached input tokens
}

const MODEL_RATES: Record<string, ModelRates> = {
  "claude-opus-4-5": { input: 15, output: 75, cache: 1.5 },
  "claude-opus-4": { input: 15, output: 75, cache: 1.5 },
  "claude-sonnet-4-5": { input: 3, output: 15, cache: 0.3 },
  "claude-sonnet-4": { input: 3, output: 15, cache: 0.3 },
  "claude-haiku-4-5": { input: 0.8, output: 4, cache: 0.08 },
};

const DEFAULT_RATES: ModelRates = { input: 15, output: 75, cache: 1.5 };

export function estimateCost(snapshot: ContextWindowSnapshot, modelId: string | null): number {
  const rates = modelId !== null && modelId in MODEL_RATES ? MODEL_RATES[modelId]! : DEFAULT_RATES;
  return (
    ((snapshot.inputTokens ?? 0) / 1_000_000) * rates.input +
    ((snapshot.outputTokens ?? 0) / 1_000_000) * rates.output +
    ((snapshot.cachedInputTokens ?? 0) / 1_000_000) * rates.cache
  );
}

export function formatCost(cost: number): string {
  if (cost < 0.001) return "$0.000";
  if (cost < 10) return `$${cost.toFixed(3)}`;
  return `$${cost.toFixed(2)}`;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function StatusBar() {
  const routeTarget = useParams({
    strict: false,
    select: (params) => resolveThreadRouteTarget(params),
  });

  const threadRef = routeTarget?.kind === "server" ? routeTarget.threadRef : null;

  const snapshot = useStore((state): ContextWindowSnapshot | null => {
    if (!threadRef) return null;
    const envState = state.environmentStateById[threadRef.environmentId];
    if (!envState) return null;
    const activityIds = envState.activityIdsByThreadId[threadRef.threadId] ?? [];
    const activityMap = envState.activityByThreadId[threadRef.threadId] ?? {};
    const activities = activityIds
      .map((id) => activityMap[id])
      .filter((a): a is OrchestrationThreadActivity => a !== undefined);
    return deriveLatestContextWindowSnapshot(activities);
  });

  if (!snapshot) return null;

  const pct = Math.round(snapshot.usedPercentage ?? 0);
  const isWarning = pct > 80;
  const cost = estimateCost(snapshot, null);

  return (
    <div
      style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        height: "26px",
        display: "flex",
        alignItems: "center",
        padding: "0 10px",
        background: "var(--app-chrome-background)",
        borderTop: `1px solid ${isWarning ? "var(--destructive)" : "var(--border)"}`,
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: "11.5px",
        color: "var(--muted-foreground)",
        zIndex: 50,
        whiteSpace: "nowrap",
        overflow: "hidden",
        userSelect: "none",
      }}
    >
      <span style={{ opacity: 0.55, marginRight: 3 }}>ctx</span>

      {/* Progress track */}
      <div
        style={{
          display: "inline-block",
          width: 72,
          height: 7,
          background: "color-mix(in srgb, var(--muted-foreground) 20%, transparent)",
          verticalAlign: "middle",
          margin: "0 5px",
          position: "relative",
          border: "1px solid color-mix(in srgb, var(--muted-foreground) 25%, transparent)",
          flexShrink: 0,
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            height: "100%",
            width: `${Math.min(100, pct)}%`,
            background: isWarning ? "var(--destructive)" : "var(--primary)",
            transition: "width 0.5s ease-out",
          }}
        />
      </div>

      <span
        style={{
          color: isWarning ? "var(--destructive)" : "var(--primary)",
          fontWeight: 500,
          marginRight: 3,
        }}
      >
        {pct}%
      </span>
      <span style={{ opacity: 0.45 }}>
        {formatContextWindowTokens(snapshot.usedTokens)}/
        {formatContextWindowTokens(snapshot.maxTokens)}
      </span>

      <span style={{ margin: "0 8px", opacity: 0.35 }}>│</span>

      <span style={{ opacity: 0.55, marginRight: 3 }}>est.</span>
      <span style={{ color: "var(--success)", fontWeight: 500 }}>{formatCost(cost)}</span>

      <span style={{ margin: "0 8px", opacity: 0.35 }}>│</span>

      {isWarning ? (
        <span style={{ color: "var(--destructive)", fontWeight: 600 }}>⚠ context near limit</span>
      ) : (
        <>
          <span style={{ opacity: 0.55, marginRight: 3 }}>in</span>
          <span style={{ fontWeight: 500 }}>
            {formatContextWindowTokens(snapshot.inputTokens)}
          </span>
          <span style={{ margin: "0 4px", opacity: 0.35 }}>·</span>
          <span style={{ opacity: 0.55, marginRight: 3 }}>out</span>
          <span style={{ fontWeight: 500 }}>
            {formatContextWindowTokens(snapshot.outputTokens)}
          </span>
        </>
      )}
    </div>
  );
}
