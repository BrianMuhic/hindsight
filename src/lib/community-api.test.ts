import { describe, expect, it } from "vitest";
import { parseDateKeyParam, parseScoreRequest } from "./community-api";

const valid = {
  dateKey: "2026-11-22",
  roundIndex: 0,
  guess: 1969,
  confidence: "hunch",
  points: 100,
  anonId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
};

describe("parseScoreRequest", () => {
  it("accepts a valid body", () => {
    expect(parseScoreRequest(valid)).toEqual(valid);
  });

  it("accepts optional dayScore", () => {
    expect(parseScoreRequest({ ...valid, dayScore: 420 })).toEqual({
      ...valid,
      dayScore: 420,
    });
  });

  it("rejects bad fields", () => {
    expect(parseScoreRequest({ ...valid, dateKey: "11-22" })).toEqual({
      error: "Invalid dateKey",
    });
    expect(parseScoreRequest({ ...valid, roundIndex: 5 })).toEqual({
      error: "Invalid roundIndex",
    });
    expect(parseScoreRequest({ ...valid, guess: 1800 })).toEqual({
      error: "Invalid guess",
    });
    expect(parseScoreRequest({ ...valid, confidence: "maybe" })).toEqual({
      error: "Invalid confidence",
    });
    expect(parseScoreRequest({ ...valid, anonId: "short" })).toEqual({
      error: "Invalid anonId",
    });
  });
});

describe("parseDateKeyParam", () => {
  it("validates ISO date keys", () => {
    expect(parseDateKeyParam("2026-11-22")).toBe("2026-11-22");
    expect(parseDateKeyParam("nope")).toBeNull();
  });
});
