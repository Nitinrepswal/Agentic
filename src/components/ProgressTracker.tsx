"use client";

import { useEffect, useState } from "react";
import { Check, RotateCcw, Award, CheckCircle2 } from "lucide-react";

interface Milestone {
  id: string;
  milestoneId: string;
  title: string;
  completed: boolean;
}

interface ProgressTrackerProps {
  refreshTrigger: number;
}

export default function ProgressTracker({ refreshTrigger }: ProgressTrackerProps) {
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [loading, setLoading] = useState(true);
  const [resetting, setResetting] = useState(false);

  const fetchProgress = async () => {
    try {
      const res = await fetch("/api/progress");
      if (res.ok) {
        const data = await res.json();
        setMilestones(data.progress || []);
      }
    } catch (error) {
      console.error("Failed to load progress:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProgress();
  }, [refreshTrigger]);

  const handleReset = async () => {
    if (!confirm("Are you sure you want to reset all your learning achievements?")) return;
    setResetting(true);
    try {
      const res = await fetch("/api/progress", { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setMilestones(data.progress || []);
      }
    } catch (error) {
      console.error("Failed to reset progress:", error);
    } finally {
      setResetting(false);
    }
  };

  const completedCount = milestones.filter((m) => m.completed).length;
  const progressPercent = milestones.length > 0 ? Math.round((completedCount / milestones.length) * 100) : 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px", height: "100%" }}>
      {/* Progress Header Card */}
      <div
        style={{
          background: "linear-gradient(135deg, hsla(270, 85%, 65%, 0.15), hsla(190, 95%, 50%, 0.05))",
          border: "1px solid var(--glass-border)",
          padding: "16px",
          borderRadius: "var(--radius-md)",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyItems: "center", gap: "8px" }}>
          <Award style={{ color: "var(--accent-cyan)" }} size={22} />
          <h3 style={{ fontSize: "1.05rem", fontWeight: 600 }}>Your Progress</h3>
        </div>
        
        {/* Progress Bar */}
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", color: "var(--text-secondary)", marginBottom: "4px" }}>
            <span>Milestones Cleared</span>
            <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>{completedCount} / {milestones.length}</span>
          </div>
          <div style={{ width: "100%", height: "6px", background: "var(--bg-primary)", borderRadius: "3px", overflow: "hidden" }}>
            <div
              style={{
                width: `${progressPercent}%`,
                height: "100%",
                background: "linear-gradient(to right, var(--accent-purple), var(--accent-cyan))",
                borderRadius: "3px",
                transition: "width 0.5s ease-out",
              }}
            />
          </div>
        </div>
      </div>

      {/* Checklist items */}
      <div style={{ display: "flex", flexDirection: "column", gap: "10px", flex: 1, overflowY: "auto" }}>
        {loading ? (
          <div style={{ color: "var(--text-muted)", fontSize: "0.85rem", padding: "12px" }}>
            Loading checklist...
          </div>
        ) : milestones.length === 0 ? (
          <div style={{ color: "var(--text-muted)", fontSize: "0.85rem", padding: "12px" }}>
            No milestones configured.
          </div>
        ) : (
          milestones.map((m) => (
            <div
              key={m.id}
              className={`milestone-item ${m.completed ? "completed" : ""}`}
              style={{
                borderWidth: "1px",
                borderStyle: "solid",
                borderColor: m.completed ? "hsla(145, 80%, 45%, 0.15)" : "transparent",
              }}
            >
              <div
                className="milestone-checkbox"
                style={{
                  background: m.completed ? "var(--success)" : "rgba(0,0,0,0.2)",
                  borderColor: m.completed ? "var(--success)" : "var(--glass-border)",
                  color: "#fff",
                }}
              >
                {m.completed && <Check size={12} strokeWidth={3} />}
              </div>
              <span
                style={{
                  fontSize: "0.85rem",
                  color: m.completed ? "var(--text-primary)" : "var(--text-secondary)",
                  textDecoration: m.completed ? "line-through" : "none",
                  opacity: m.completed ? 0.75 : 1,
                  lineHeight: "1.3",
                }}
              >
                {m.title}
              </span>
            </div>
          ))
        )}
      </div>

      {/* Action Footer */}
      <div style={{ borderTop: "1px solid var(--glass-border)", paddingTop: "14px" }}>
        <button
          onClick={handleReset}
          className="btn-secondary"
          style={{
            width: "100%",
            padding: "10px",
            fontSize: "0.85rem",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
          }}
          disabled={resetting || loading}
        >
          <RotateCcw size={14} />
          <span>Reset Challenges</span>
        </button>
      </div>
    </div>
  );
}
