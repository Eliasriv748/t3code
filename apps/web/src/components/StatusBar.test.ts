import { describe, expect, it } from "vitest";
import { estimateCost, formatCost } from "./StatusBar";
import type { ContextWindowSnapshot } from "~/lib/contextWindow";

function makeSnapshot(overrides: Partial<ContextWindowSnapshot> = {}): ContextWindowSnapshot {
  return {
    usedTokens: 0,
    maxTokens: null,
    remainingTokens: null,
    usedPercentage: null,
    remainingPercentage: null,
    inputTokens: null,
    cachedInputTokens: null,
    outputTokens: null,
    reasoningOutputTokens: null,
    lastUsedTokens: null,
    lastInputTokens: null,
    lastCachedInputTokens: null,
    lastOutputTokens: null,
    lastReasoningOutputTokens: null,
    totalProcessedTokens: null,
    toolUses: null,
    durationMs: null,
    compactsAutomatically: false,
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("estimateCost", () => {
  it("returns 0 when all token fields are null", () => {
    expect(estimateCost(makeSnapshot(), null)).toBe(0);
  });

  it("calculates claude-opus-4-5 input: 1M tokens = $15", () => {
    expect(
      estimateCost(makeSnapshot({ inputTokens: 1_000_000 }), "claude-opus-4-5"),
    ).toBeCloseTo(15);
  });

  it("calculates claude-opus-4-5 output: 1M tokens = $75", () => {
    expect(
      estimateCost(makeSnapshot({ outputTokens: 1_000_000 }), "claude-opus-4-5"),
    ).toBeCloseTo(75);
  });

  it("calculates cached input at $1.50/MTok", () => {
    expect(
      estimateCost(makeSnapshot({ cachedInputTokens: 1_000_000 }), "claude-opus-4-5"),
    ).toBeCloseTo(1.5);
  });

  it("sums all token types correctly", () => {
    const snapshot = makeSnapshot({
      inputTokens: 100_000,
      outputTokens: 10_000,
      cachedInputTokens: 50_000,
    });
    // 0.1*15 + 0.01*75 + 0.05*1.5 = 1.5 + 0.75 + 0.075 = 2.325
    expect(estimateCost(snapshot, "claude-opus-4-5")).toBeCloseTo(2.325, 3);
  });

  it("uses claude-sonnet-4-5 rates: $3 input/MTok", () => {
    expect(
      estimateCost(makeSnapshot({ inputTokens: 1_000_000 }), "claude-sonnet-4-5"),
    ).toBeCloseTo(3);
  });

  it("uses claude-haiku-4-5 rates: $0.80 input/MTok", () => {
    expect(
      estimateCost(makeSnapshot({ inputTokens: 1_000_000 }), "claude-haiku-4-5"),
    ).toBeCloseTo(0.8);
  });

  it("falls back to opus rates for an unrecognised model string", () => {
    expect(
      estimateCost(makeSnapshot({ inputTokens: 1_000_000 }), "unknown-model-xyz"),
    ).toBeCloseTo(15);
  });

  it("falls back to opus rates when modelId is null", () => {
    expect(estimateCost(makeSnapshot({ inputTokens: 1_000_000 }), null)).toBeCloseTo(15);
  });
});

describe("formatCost", () => {
  it("formats zero as '$0.000'", () => {
    expect(formatCost(0)).toBe("$0.000");
  });

  it("formats sub-$0.001 as '$0.000'", () => {
    expect(formatCost(0.0009)).toBe("$0.000");
  });

  it("formats $0.004 with 3 decimal places", () => {
    expect(formatCost(0.0043)).toBe("$0.004");
  });

  it("formats $0.043 with 3 decimal places", () => {
    expect(formatCost(0.043)).toBe("$0.043");
  });

  it("formats $1.234 with 3 decimal places", () => {
    expect(formatCost(1.234)).toBe("$1.234");
  });

  it("formats $15.678 with 2 decimal places (above $10)", () => {
    expect(formatCost(15.678)).toBe("$15.68");
  });
});
