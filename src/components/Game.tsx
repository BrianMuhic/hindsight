"use client";

import { useEffect, useMemo, useState } from "react";
import { itemYear } from "@/content/items";
import {
  type DayCommunityStats,
  type RoundCommunityStats,
  submitRound,
} from "@/lib/community";
import { MAX_YEAR, MIN_YEAR, buildPuzzle, localDateKey } from "@/lib/daily";
import { ROUNDS_PER_PUZZLE, type ConfidenceId, scoreRound } from "@/lib/scoring";
import { computeStats, dayScore } from "@/lib/stats";
import {
  EMPTY_PROGRESS,
  type Progress,
  type StoredDay,
  type StoredRound,
  loadProgress,
  saveProgress,
  upsertDay,
} from "@/lib/storage";
import { Clipping } from "./Clipping";
import { ConfidencePicker } from "./ConfidencePicker";
import { Intro } from "./Intro";
import { RoundReveal } from "./RoundReveal";
import { Summary } from "./Summary";
import { Timeline } from "./Timeline";

type Phase = "intro" | "guess" | "confidence" | "reveal" | "summary";

const DEFAULT_YEAR = Math.round((MIN_YEAR + MAX_YEAR) / 2);

export function Game() {
  /**
   * The puzzle depends on the player's local date, so nothing day-specific can render until
   * after mount without risking a hydration mismatch.
   */
  const [dateKey, setDateKey] = useState<string | null>(null);
  const [progress, setProgress] = useState<Progress>(EMPTY_PROGRESS);
  const [phase, setPhase] = useState<Phase>("intro");
  const [roundIndex, setRoundIndex] = useState(0);
  const [guess, setGuess] = useState(DEFAULT_YEAR);
  const [played, setPlayed] = useState<StoredRound[]>([]);
  const [roundCommunity, setRoundCommunity] = useState<RoundCommunityStats | null>(
    null,
  );
  const [dayCommunity, setDayCommunity] = useState<DayCommunityStats | null>(null);

  useEffect(() => {
    const today = localDateKey();
    const stored = loadProgress();
    setDateKey(today);
    setProgress(stored);

    const existing = stored.days[today];
    if (existing?.complete) {
      setPlayed(existing.rounds);
      setPhase("summary");
    } else if (existing && existing.rounds.length > 0) {
      // Resume a half-finished day rather than making them start over.
      setPlayed(existing.rounds);
      setRoundIndex(existing.rounds.length);
      setPhase("guess");
    }
  }, []);

  const puzzle = useMemo(() => (dateKey ? buildPuzzle(dateKey) : null), [dateKey]);

  const today: StoredDay | null = useMemo(() => {
    if (!puzzle) return null;
    return {
      dateKey: puzzle.dateKey,
      number: puzzle.number,
      rounds: played,
      complete: played.length === ROUNDS_PER_PUZZLE,
    };
  }, [played, puzzle]);

  const stats = useMemo(() => {
    if (!dateKey || !today) return null;
    return computeStats(upsertDay(progress, today), dateKey);
  }, [dateKey, progress, today]);

  if (!puzzle || !dateKey || !today || !stats) {
    return <div className="h-96" aria-busy="true" />;
  }

  const item = puzzle.rounds[Math.min(roundIndex, ROUNDS_PER_PUZZLE - 1)];
  const lastPlayed = played[played.length - 1];

  const commitConfidence = (confidence: ConfidenceId) => {
    const actual = itemYear(item);
    const score = scoreRound(guess, actual, confidence);

    const round: StoredRound = {
      itemId: item.id,
      guess,
      actual,
      confidence,
      error: score.error,
      points: score.points,
      tile: score.band.tile,
    };

    const rounds = [...played, round];
    const day: StoredDay = {
      dateKey: puzzle.dateKey,
      number: puzzle.number,
      rounds,
      complete: rounds.length === ROUNDS_PER_PUZZLE,
    };

    const next = upsertDay(progress, day);
    setPlayed(rounds);
    setProgress(next);
    saveProgress(next);
    setRoundCommunity(null);
    setPhase("reveal");

    const total = dayScore(day);
    void submitRound({
      dateKey: puzzle.dateKey,
      roundIndex: rounds.length - 1,
      guess,
      confidence,
      points: score.points,
      ...(day.complete ? { dayScore: total } : {}),
    }).then((response) => {
      if (!response) return;
      setRoundCommunity(response.round);
      if (response.day) setDayCommunity(response.day);
    });
  };

  const advance = () => {
    if (played.length === ROUNDS_PER_PUZZLE) {
      setPhase("summary");
      return;
    }
    setRoundIndex(played.length);
    setGuess(DEFAULT_YEAR);
    setRoundCommunity(null);
    setPhase("guess");
  };

  if (phase === "intro") {
    return (
      <Intro
        puzzleNumber={puzzle.number}
        streak={stats.streak}
        onStart={() => setPhase("guess")}
      />
    );
  }

  if (phase === "summary") {
    return (
      <Summary
        day={today}
        stats={stats}
        items={puzzle.rounds}
        initialCommunity={dayCommunity}
      />
    );
  }

  return (
    <div className="flex flex-col gap-7">
      <Clipping item={item} round={roundIndex + 1} total={ROUNDS_PER_PUZZLE} />

      <Timeline
        min={MIN_YEAR}
        max={MAX_YEAR}
        value={phase === "reveal" && lastPlayed ? lastPlayed.guess : guess}
        onChange={setGuess}
        disabled={phase !== "guess"}
        actual={phase === "reveal" && lastPlayed ? lastPlayed.actual : null}
      />

      {phase === "guess" && (
        <button
          type="button"
          onClick={() => setPhase("confidence")}
          className="w-full border border-ink bg-ink px-4 py-3.5 font-serif text-lg text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Lock in {guess}
        </button>
      )}

      {phase === "confidence" && (
        <ConfidencePicker guess={guess} onPick={commitConfidence} />
      )}

      {phase === "reveal" && lastPlayed && (
        <RoundReveal
          item={item}
          round={lastPlayed}
          score={scoreRound(lastPlayed.guess, lastPlayed.actual, lastPlayed.confidence)}
          isLastRound={played.length === ROUNDS_PER_PUZZLE}
          community={roundCommunity}
          onContinue={advance}
        />
      )}
    </div>
  );
}
