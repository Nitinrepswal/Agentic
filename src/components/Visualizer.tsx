"use client";

import React from "react";
import { ArrowRight, Cpu, Database, Search, MessageSquare, Terminal } from "lucide-react";

interface VisualizerProps {
  state: any;
  loading: boolean;
}

export default function Visualizer({ state, loading }: VisualizerProps) {
  // Determine node statuses
  const getStepStatus = (step: "ingestion" | "retrieval" | "generation" | "supervisor") => {
    const hasChunks = state.chunks && state.chunks.length > 0;
    const hasQuery = state.query && state.query.trim().length > 0;
    const hasContext = state.retrievedContext && state.retrievedContext.length > 0;
    const hasAnswer = state.generatedAnswer && state.generatedAnswer.trim().length > 0;

    if (step === "supervisor") {
      if (loading) return "active";
      if (hasAnswer) return "completed";
      return "active";
    }

    if (step === "ingestion") {
      if (loading && state.currentStep === "idle" && state.documentText) return "active";
      if (hasChunks) return "completed";
      if (state.documentText) return "active";
      return "pending";
    }

    if (step === "retrieval") {
      if (loading && state.currentStep === "retrieval" && hasQuery) return "active";
      if (hasContext) return "completed";
      if (hasChunks && hasQuery) return "active";
      return "pending";
    }

    if (step === "generation") {
      if (loading && state.currentStep === "generation") return "active";
      if (hasAnswer) return "completed";
      if (hasContext) return "active";
      return "pending";
    }

    return "pending";
  };

  const statusIngestion = getStepStatus("ingestion");
  const statusRetrieval = getStepStatus("retrieval");
  const statusGeneration = getStepStatus("generation");
  const statusSupervisor = getStepStatus("supervisor");

  return (
    <div
      className="glass-panel"
      style={{
        display: "flex",
        flexDirection: "column",
        flex: 1,
        padding: "24px",
        position: "relative",
        background: "var(--bg-secondary)",
        minHeight: "450px",
        overflow: "hidden",
        justifyContent: "space-between",
      }}
    >
      {/* Panel Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h3 style={{ fontSize: "1.1rem", fontWeight: 600, color: "var(--text-primary)" }}>
            LangGraph Execution Pipeline
          </h3>
          <p style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
            Visualizes active agent nodes and programmatic routing decisions
          </p>
        </div>
        <div style={{ display: "flex", gap: "10px", fontSize: "0.75rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
            <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--accent-purple)" }} />
            <span style={{ color: "var(--text-secondary)" }}>Active</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
            <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--success)" }} />
            <span style={{ color: "var(--text-secondary)" }}>Completed</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
            <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--text-muted)" }} />
            <span style={{ color: "var(--text-secondary)" }}>Pending</span>
          </div>
        </div>
      </div>

      {/* SVG Canvas for Flow Connectors */}
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "300px",
          margin: "20px 0",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <svg
          style={{
            position: "absolute",
            width: "100%",
            height: "100%",
            top: 0,
            left: 0,
            pointerEvents: "none",
            zIndex: 1,
          }}
        >
          <defs>
            <linearGradient id="grad-active" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--accent-purple)" />
              <stop offset="100%" stopColor="var(--accent-cyan)" />
            </linearGradient>
            <linearGradient id="grad-completed" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--success)" />
              <stop offset="100%" stopColor="var(--accent-cyan)" />
            </linearGradient>
          </defs>

          {/* Connectors Layout:
              Start (50, 150) -> Supervisor (250, 150)
              Supervisor (250, 150) -> Ingestion (450, 60)
              Supervisor (250, 150) -> Retrieval (450, 240)
              Retrieval (450, 240) -> Generation (650, 150)
              Ingestion (450, 60) -> End (850, 150)
              Generation (650, 150) -> End (850, 150)
          */}

          {/* Line: Start -> Supervisor */}
          <path
            d="M 60,150 L 170,150"
            stroke="var(--accent-purple)"
            strokeWidth="2.5"
            fill="none"
            className="flow-line-active"
          />

          {/* Line: Supervisor -> Ingestion */}
          <path
            d="M 270,120 Q 300,50 370,50"
            stroke={statusIngestion === "completed" ? "var(--success)" : statusIngestion === "active" ? "url(#grad-active)" : "var(--glass-border)"}
            strokeWidth="2"
            strokeDasharray={statusIngestion === "active" ? "6, 6" : "none"}
            fill="none"
            className={statusIngestion === "active" ? "flow-line-dash" : ""}
          />

          {/* Line: Supervisor -> Retrieval */}
          <path
            d="M 270,180 Q 300,250 370,250"
            stroke={statusRetrieval === "completed" ? "var(--success)" : statusRetrieval === "active" ? "url(#grad-active)" : "var(--glass-border)"}
            strokeWidth="2"
            strokeDasharray={statusRetrieval === "active" ? "6, 6" : "none"}
            fill="none"
            className={statusRetrieval === "active" ? "flow-line-dash" : ""}
          />

          {/* Line: Retrieval -> Generation */}
          <path
            d="M 490,250 Q 560,250 590,180"
            stroke={statusGeneration === "completed" ? "var(--success)" : statusGeneration === "active" ? "url(#grad-active)" : "var(--glass-border)"}
            strokeWidth="2"
            strokeDasharray={statusGeneration === "active" ? "6, 6" : "none"}
            fill="none"
            className={statusGeneration === "active" ? "flow-line-dash" : ""}
          />

          {/* Line: Ingestion -> End */}
          <path
            d="M 490,50 Q 560,50 590,120"
            stroke={statusIngestion === "completed" ? "var(--success)" : "var(--glass-border)"}
            strokeWidth="2"
            fill="none"
          />

          {/* Line: Generation -> End */}
          <path
            d="M 690,150 L 760,150"
            stroke={statusGeneration === "completed" ? "var(--success)" : "var(--glass-border)"}
            strokeWidth="2"
            fill="none"
          />
        </svg>

        {/* Nodes Layer */}
        
        {/* Node: START */}
        <div
          style={{
            position: "absolute",
            left: "2%",
            top: "50%",
            transform: "translateY(-50%)",
            background: "rgba(0,0,0,0.4)",
            border: "1px solid var(--accent-purple)",
            borderRadius: "20px",
            padding: "8px 16px",
            fontSize: "0.8rem",
            fontWeight: 700,
            zIndex: 5,
            color: "var(--accent-purple)",
            boxShadow: "0 0 10px rgba(190, 75, 255, 0.2)",
          }}
        >
          START
        </div>

        {/* Node: SUPERVISOR (Router) */}
        <div
          className={`graph-node ${statusSupervisor}`}
          style={{
            position: "absolute",
            left: "22%",
            top: "50%",
            transform: "translate(-50%, -50%)",
          }}
        >
          <div
            style={{
              padding: "6px",
              borderRadius: "6px",
              background: statusSupervisor === "completed" ? "var(--success)" : "var(--accent-purple)",
              color: "#fff",
              marginBottom: "8px",
            }}
          >
            <Cpu size={16} />
          </div>
          <h4 style={{ fontSize: "0.85rem", fontWeight: 600 }}>Supervisor</h4>
          <span style={{ fontSize: "0.7rem", color: "var(--text-secondary)", marginTop: "4px" }}>
            Router Edge
          </span>
        </div>

        {/* Node: INGESTION AGENT */}
        <div
          className={`graph-node ${statusIngestion}`}
          style={{
            position: "absolute",
            left: "52%",
            top: "16%",
            transform: "translate(-50%, -50%)",
          }}
        >
          <div
            style={{
              padding: "6px",
              borderRadius: "6px",
              background: statusIngestion === "completed" ? "var(--success)" : "var(--bg-tertiary)",
              color: statusIngestion === "completed" ? "#fff" : "var(--text-secondary)",
              marginBottom: "8px",
            }}
          >
            <Database size={16} />
          </div>
          <h4 style={{ fontSize: "0.85rem", fontWeight: 600 }}>Ingestion Agent</h4>
          <span style={{ fontSize: "0.7rem", color: "var(--text-secondary)", marginTop: "4px" }}>
            Chunk & Vectorize
          </span>
        </div>

        {/* Node: RETRIEVAL AGENT */}
        <div
          className={`graph-node ${statusRetrieval}`}
          style={{
            position: "absolute",
            left: "52%",
            top: "84%",
            transform: "translate(-50%, -50%)",
          }}
        >
          <div
            style={{
              padding: "6px",
              borderRadius: "6px",
              background: statusRetrieval === "completed" ? "var(--success)" : "var(--bg-tertiary)",
              color: statusRetrieval === "completed" ? "#fff" : "var(--text-secondary)",
              marginBottom: "8px",
            }}
          >
            <Search size={16} />
          </div>
          <h4 style={{ fontSize: "0.85rem", fontWeight: 600 }}>Retrieval Agent</h4>
          <span style={{ fontSize: "0.7rem", color: "var(--text-secondary)", marginTop: "4px" }}>
            Query & Search
          </span>
        </div>

        {/* Node: GENERATION AGENT */}
        <div
          className={`graph-node ${statusGeneration}`}
          style={{
            position: "absolute",
            left: "82%",
            top: "50%",
            transform: "translate(-50%, -50%)",
          }}
        >
          <div
            style={{
              padding: "6px",
              borderRadius: "6px",
              background: statusGeneration === "completed" ? "var(--success)" : "var(--bg-tertiary)",
              color: statusGeneration === "completed" ? "#fff" : "var(--text-secondary)",
              marginBottom: "8px",
            }}
          >
            <MessageSquare size={16} />
          </div>
          <h4 style={{ fontSize: "0.85rem", fontWeight: 600 }}>Generation Agent</h4>
          <span style={{ fontSize: "0.7rem", color: "var(--text-secondary)", marginTop: "4px" }}>
            LLM Synthesis
          </span>
        </div>

        {/* Node: END */}
        <div
          style={{
            position: "absolute",
            right: "2%",
            top: "50%",
            transform: "translateY(-50%)",
            background: "rgba(0,0,0,0.4)",
            border: `1px solid ${statusGeneration === "completed" ? "var(--success)" : "var(--glass-border)"}`,
            borderRadius: "20px",
            padding: "8px 16px",
            fontSize: "0.8rem",
            fontWeight: 700,
            zIndex: 5,
            color: statusGeneration === "completed" ? "var(--success)" : "var(--text-secondary)",
            boxShadow: statusGeneration === "completed" ? "0 0 10px rgba(16, 185, 129, 0.2)" : "none",
          }}
        >
          END
        </div>
      </div>

      {/* Console log display at the bottom of visualizer */}
      <div
        className="glass-panel"
        style={{
          background: "#05070c",
          border: "1px solid hsla(0,0%,100%,0.05)",
          borderRadius: "var(--radius-sm)",
          padding: "12px 16px",
          fontFamily: "'Space Grotesk', monospace",
          fontSize: "0.8rem",
          color: "var(--accent-cyan)",
          maxHeight: "100px",
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: "4px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--text-secondary)", marginBottom: "4px", fontWeight: 600 }}>
          <Terminal size={14} />
          <span>Active Execution Terminal Logs</span>
        </div>
        
        {state.logs && state.logs.length > 0 ? (
          state.logs.map((log: string, idx: number) => (
            <div key={idx} style={{ color: log.includes("⚠️") ? "var(--warning)" : log.includes("❌") ? "var(--error)" : log.includes("📥") || log.includes("🔍") || log.includes("🤖") ? "#c084fc" : "var(--text-secondary)" }}>
              {log}
            </div>
          ))
        ) : (
          <div style={{ color: "var(--text-muted)" }}>
            Graph idle. Configure parameters and upload a document to begin.
          </div>
        )}
      </div>

      {/* Flow Line CSS Animation */}
      <style jsx global>{`
        @keyframes dash {
          to {
            stroke-dashoffset: -40;
          }
        }
        .flow-line-dash {
          animation: dash 1s linear infinite;
        }
        .flow-line-active {
          stroke-dasharray: 8, 4;
          animation: dash 2s linear infinite;
        }
      `}</style>
    </div>
  );
}
