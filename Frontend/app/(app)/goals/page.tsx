"use client";

import { useEffect, useState } from "react";
import { createGoal, deleteGoal, fetchGoals, updateGoalStatus } from "@/lib/data/goals";
import type { Goal, GoalStatus } from "@/lib/types";
import {
  EmptyState,
  ErrorNotice,
  Notice,
  PageHeader,
  TextField,
} from "@/components/ui";

const STATUS_LABEL: Record<GoalStatus, string> = {
  "in-progress": "In progress",
  "at-risk": "At risk",
  completed: "Completed",
};

export default function GoalsPage() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [configured, setConfigured] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [newGoal, setNewGoal] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const result = await fetchGoals();
    setGoals(result.data ?? []);
    setConfigured(result.configured);
    setError(result.error);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async () => {
    const text = newGoal.trim();
    if (!text || saving) return;
    setSaving(true);
    setError(null);
    const result = await createGoal({ text, target: null });
    setSaving(false);
    if (!result.ok) {
      setError(
        result.configured
          ? (result.error ?? "Unable to add the goal.")
          : "Supabase is not configured — the goal was not saved.",
      );
      return;
    }
    const created = result.data;
    if (!created) {
      setError("Unable to add the goal. Please try again.");
      return;
    }
    setNewGoal("");
    setGoals((prev) => [...prev, created]);
  };

  const handleToggle = async (goal: Goal) => {
    const nextStatus: GoalStatus =
      goal.status === "completed" ? "in-progress" : "completed";
    const result = await updateGoalStatus(goal.id, nextStatus);
    if (result.ok) {
      setGoals((prev) =>
        prev.map((g) => (g.id === goal.id ? { ...g, status: nextStatus } : g)),
      );
    } else {
      setError(result.error ?? "Unable to update the goal.");
    }
  };

  const handleDelete = async (id: string) => {
    const result = await deleteGoal(id);
    if (result.ok) {
      setGoals((prev) => prev.filter((g) => g.id !== id));
    } else {
      setError(result.error ?? "Unable to delete the goal.");
    }
  };

  return (
    <>
      <PageHeader title="Goals" subtitle="Track the habits and targets that matter." />

      {!configured ? (
        <Notice>
          Supabase is not configured yet. Goals are not persisted.
        </Notice>
      ) : null}
      {error ? <ErrorNotice onRetry={load}>{error}</ErrorNotice> : null}

      <div className="tp-card">
        <h2 className="tp-card__title">Add a goal</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAdd();
          }}
        >
          <TextField
            label="Goal"
            name="goal"
            placeholder="e.g. Complete 20 journal entries this month"
            value={newGoal}
            onChange={(e) => setNewGoal(e.target.value)}
            hint="Habit-based goals need no numeric target for now."
          />
          <button
            type="submit"
            className="tp-btn tp-btn--primary"
            disabled={!newGoal.trim() || saving}
          >
            {saving ? "Adding…" : "Add goal"}
          </button>
        </form>
      </div>

      <div className="tp-card">
        <h2 className="tp-card__title">My goals ({goals.length})</h2>
        {loading ? (
          <p className="tp-empty">Loading goals…</p>
        ) : goals.length === 0 ? (
          <EmptyState title="No goals yet" description="Set your first goal above." />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {goals.map((goal) => {
              const tone =
                goal.status === "completed"
                  ? "var(--tp-accent)"
                  : goal.status === "at-risk"
                    ? "var(--tp-danger)"
                    : "var(--tp-border)";
              return (
                <div
                  key={goal.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                    padding: "14px 16px",
                    background: "var(--tp-surface)",
                    border: `1px solid ${tone}`,
                    borderRadius: "var(--tp-radius)",
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <p
                      style={{
                        margin: 0,
                        color: "var(--tp-text)",
                        fontWeight: 500,
                        fontSize: "14px",
                      }}
                    >
                      {goal.text}
                    </p>
                    {goal.target !== null && goal.current !== null ? (
                      <p style={{ margin: "2px 0 0", color: "var(--tp-faint)", fontSize: "13px" }}>
                        Progress: {goal.current}/{goal.target}
                      </p>
                    ) : null}
                    <p style={{ margin: 0, color: "var(--tp-faint)", fontSize: "12px" }}>
                      {STATUS_LABEL[goal.status]}
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      type="button"
                      className="tp-btn tp-btn--ghost tp-btn--sm"
                      onClick={() => handleToggle(goal)}
                    >
                      {goal.status === "completed" ? "Reopen" : "Complete"}
                    </button>
                    <button
                      type="button"
                      className="tp-btn tp-btn--danger tp-btn--sm"
                      onClick={() => handleDelete(goal.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}