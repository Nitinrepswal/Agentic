"use client";

import { useEffect, useState } from "react";
import Header from "@/components/Header";
import ProgressTracker from "@/components/ProgressTracker";
import ControlPanel from "@/components/ControlPanel";
import Visualizer from "@/components/Visualizer";
import Inspector from "@/components/Inspector";
import { Save, FolderOpen, Trash2, Award, BookOpen } from "lucide-react";

// Default state model matching LangGraph GraphAnnotation schema
const DEFAULT_STATE = {
  documentName: "The RAG Paradigm.txt",
  documentText: `Retrieval-Augmented Generation (RAG) is a technique that optimizes the output of a Large Language Model (LLM) by referencing an authoritative knowledge base outside of its training data before generating a response. 

Standard LLMs are trained on vast amounts of data, but this data is static. It does not include private documents or real-time information. RAG solves this limitation by introducing a two-step process:
1. Retrieval: When a query is received, the system searches a vector database to find documents that match the user's request.
2. Generation: The retrieved documents are combined with the user's original query and sent as context to the LLM, which synthesizes a grounded answer.

This architecture reduces hallucinations, improves factuality, and allows the model to reference its sources. In educational environments, RAG demonstrates how high-dimensional semantic spaces can align queries with correct answers.`,
  query: "",
  chunkSize: 500,
  chunkOverlap: 50,
  topK: 3,
  chunks: [],
  embeddingsCount: 0,
  sampleEmbedding: [],
  retrievedContext: [],
  generatedAnswer: "",
  currentStep: "idle",
  logs: ["📋 System initialized. Select a document template or upload your own text to begin."],
};

export default function Home() {
  const [graphState, setGraphState] = useState<any>(DEFAULT_STATE);
  const [loading, setLoading] = useState(false);
  const [isMock, setIsMock] = useState(true);
  
  // Triggers reload of achievements list in the sidebar
  const [progressTrigger, setProgressTrigger] = useState(0);
  
  // Workspace saving state
  const [savedSessions, setSavedSessions] = useState<any[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [sessionNameInput, setSessionNameInput] = useState("");
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showLoadModal, setShowLoadModal] = useState(false);

  // Fetch status mode and saved sessions on load
  const fetchStatusAndSessions = async () => {
    try {
      const res = await fetch("/api/rag");
      if (res.ok) {
        const data = await res.json();
        setSavedSessions(data.sessions || []);
        setIsMock(data.isMock !== undefined ? data.isMock : true);
      }
    } catch (error) {
      console.error("Failed to load sessions:", error);
    }
  };

  useEffect(() => {
    fetchStatusAndSessions();
  }, []);

  const handleStepRun = async (actionType: "run" | "reset") => {
    if (actionType === "reset") {
      setGraphState(DEFAULT_STATE);
      setCurrentSessionId(null);
      setSessionNameInput("");
      return;
    }

    setLoading(true);
    // Append routing start log
    const stateWithLog = {
      ...graphState,
      logs: [...(graphState.logs || []), "🚀 Triggered supervisor agent..."],
    };

    try {
      const res = await fetch("/api/rag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "run",
          state: stateWithLog,
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to run step");
      }

      const data = await res.json();
      if (data.state) {
        setGraphState(data.state);
        setIsMock(data.mode?.isMock ?? true);
        // Increment trigger to reload checklists in sidebar
        setProgressTrigger((prev) => prev + 1);
      }
    } catch (err: any) {
      setGraphState((prev: any) => ({
        ...prev,
        logs: [...(prev.logs || []), `❌ Error during step: ${err.message}`],
      }));
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionNameInput.trim()) return;

    try {
      const res = await fetch("/api/rag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          state: graphState,
          sessionId: currentSessionId,
          sessionName: sessionNameInput,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.session) {
          if (!currentSessionId) {
            setCurrentSessionId(data.session.id);
          }
          // Reload list of sessions
          fetchStatusAndSessions();
          setShowSaveModal(false);
        }
      }
    } catch (error) {
      console.error("Failed to save session:", error);
    }
  };

  const handleLoadSession = (session: any) => {
    try {
      const loadedState = JSON.parse(session.stateJson);
      setGraphState(loadedState);
      setCurrentSessionId(session.id);
      setSessionNameInput(session.sessionName);
      setShowLoadModal(false);
    } catch (error) {
      console.error("Failed to parse loaded state:", error);
    }
  };

  const handleDeleteSession = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this saved session?")) return;

    try {
      const res = await fetch(`/api/rag?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        if (currentSessionId === id) {
          setCurrentSessionId(null);
          setSessionNameInput("");
        }
        fetchStatusAndSessions();
      }
    } catch (error) {
      console.error("Failed to delete session:", error);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh", overflow: "hidden" }}>
      {/* 1. Header Row */}
      <Header isMock={isMock} />

      {/* 2. Main Workspace Row (Grid columns: Left Sidebar, Visualizer Panel, Right Details Inspector) */}
      <div className="dashboard-grid">
        
        {/* PANEL LEFT: Parameters Control, Document Select, Sliders */}
        <ControlPanel
          state={graphState}
          onStateChange={setGraphState}
          onStepRun={handleStepRun}
          loading={loading}
        />

        {/* PANEL CENTER: Graph Visualization & Logs Console */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "24px",
            padding: "24px",
            height: "100%",
            overflowY: "auto",
            borderRight: "1px solid var(--glass-border)",
            background: "#080b11",
          }}
        >
          {/* Dashboard Subheader Actions */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <BookOpen style={{ color: "var(--accent-purple)" }} size={20} />
              <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                Active Document: <strong style={{ color: "var(--text-primary)" }}>{graphState.documentName}</strong>
              </span>
            </div>

            <div style={{ display: "flex", gap: "10px" }}>
              <button
                className="btn-secondary"
                onClick={() => {
                  setSessionNameInput(sessionNameInput || `RAG Study Run - ${graphState.documentName.split(".")[0]}`);
                  setShowSaveModal(true);
                }}
                style={{ padding: "8px 12px", fontSize: "0.8rem", gap: "6px" }}
              >
                <Save size={14} />
                <span>Save Workspace</span>
              </button>
              <button
                className="btn-secondary"
                onClick={() => setShowLoadModal(true)}
                style={{ padding: "8px 12px", fontSize: "0.8rem", gap: "6px" }}
              >
                <FolderOpen size={14} />
                <span>Load Run</span>
              </button>
            </div>
          </div>

          <Visualizer state={graphState} loading={loading} />
        </div>

        {/* PANEL RIGHT SIDEBAR: Split into (Inspector Details) or (Achievements Challenges List) */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            height: "100%",
            background: "var(--bg-secondary)",
            overflow: "hidden"
          }}
        >
          {/* Top Half: Detail Inspector */}
          <div style={{ flex: 1, minHeight: "65%", borderBottom: "1px solid var(--glass-border)", overflow: "hidden" }}>
            <Inspector state={graphState} />
          </div>

          {/* Bottom Half: Achievements progress list */}
          <div style={{ flex: "0 0 35%", minHeight: "35%", padding: "20px", overflowY: "auto", background: "hsl(220, 30%, 9%)" }}>
            <ProgressTracker refreshTrigger={progressTrigger} />
          </div>
        </div>
      </div>

      {/* --- POPUP SAVE MODAL --- */}
      {showSaveModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            background: "rgba(0,0,0,0.6)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
        >
          <div className="glass-panel" style={{ width: "100%", maxWidth: "400px", padding: "24px", display: "flex", flexDirection: "column", gap: "16px" }}>
            <h3 style={{ fontSize: "1.1rem" }}>Save Current Session</h3>
            <form onSubmit={handleSaveSession} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <label style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>Session Name</label>
                <input
                  type="text"
                  className="input-field"
                  value={sessionNameInput}
                  onChange={(e) => setSessionNameInput(e.target.value)}
                  placeholder="e.g. Ingestion Test Run"
                  required
                />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "6px" }}>
                <button type="button" className="btn-secondary" onClick={() => setShowSaveModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Confirm Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- POPUP LOAD MODAL --- */}
      {showLoadModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            background: "rgba(0,0,0,0.6)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
        >
          <div className="glass-panel" style={{ width: "100%", maxWidth: "460px", padding: "24px", display: "flex", flexDirection: "column", gap: "16px", maxHeight: "80vh" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ fontSize: "1.1rem" }}>Load Saved Run</h3>
              <button
                style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: "1.2rem" }}
                onClick={() => setShowLoadModal(false)}
              >
                &times;
              </button>
            </div>
            
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", overflowY: "auto", paddingRight: "4px" }}>
              {savedSessions.length === 0 ? (
                <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", textAlign: "center", padding: "20px 0" }}>
                  No saved sessions found.
                </p>
              ) : (
                savedSessions.map((s) => (
                  <div
                    key={s.id}
                    onClick={() => handleLoadSession(s)}
                    className="glass-panel-interactive"
                    style={{
                      padding: "12px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      cursor: "pointer",
                      background: "rgba(255,255,255,0.02)",
                    }}
                  >
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <span style={{ fontSize: "0.9rem", fontWeight: 600, color: "var(--text-primary)" }}>{s.sessionName}</span>
                      <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                        Doc: {s.documentName} | Saved: {new Date(s.updatedAt).toLocaleString()}
                      </span>
                    </div>
                    <button
                      onClick={(e) => handleDeleteSession(s.id, e)}
                      style={{
                        background: "none",
                        border: "none",
                        color: "var(--text-muted)",
                        cursor: "pointer",
                        padding: "6px",
                        borderRadius: "4px",
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.color = "var(--error)")}
                      onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-muted)")}
                      title="Delete Run"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
