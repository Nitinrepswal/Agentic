"use client";

import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import { Info, Code, FileText, Database, ShieldAlert } from "lucide-react";

interface InspectorProps {
  state: any;
}

export default function Inspector({ state }: InspectorProps) {
  const [activeTab, setActiveTab] = useState<"chunks" | "retrieval" | "prompt">("chunks");

  const chunksCount = state.chunks?.length || 0;
  const retrievedCount = state.retrievedContext?.length || 0;
  const sampleVector = state.sampleEmbedding || [];

  // Helper to color vector stripes based on float magnitudes
  const getVectorStripeColor = (val: number) => {
    // Value range usually -1.0 to 1.0 (especially after cosine normalization)
    // Map negative values to cyan scale, positive values to purple/magenta scale
    if (val < 0) {
      const intensity = Math.min(Math.abs(val) * 100, 100);
      return `hsl(190, 95%, ${Math.max(10, 85 - intensity)}%)`;
    } else {
      const intensity = Math.min(val * 100, 100);
      return `hsl(280, 95%, ${Math.max(10, 85 - intensity)}%)`;
    }
  };

  // Render context formatted system prompt
  const getCombinedPrompt = () => {
    if (!state.query) return "";
    const contextString = (state.retrievedContext || [])
      .map((c: any, i: number) => `[Source Chunk #${i + 1}]\n${c.text}`)
      .join("\n\n");

    return `You are an educational assistant. You must answer the user's question STRICTLY based on the provided retrieved document context below...

RETRIEVED DOCUMENT CONTEXT:
${contextString || "(Not retrieved yet)"}

USER QUESTION:
${state.query}

Format your response in Markdown, highlighting citations...`;
  };

  return (
    <div className="dashboard-panel" style={{ padding: 0, overflow: "hidden" }}>
      {/* Tab Select Header */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr 1fr",
          borderBottom: "1px solid var(--glass-border)",
          background: "var(--bg-secondary)",
        }}
      >
        <button
          onClick={() => setActiveTab("chunks")}
          style={{
            padding: "14px",
            border: "none",
            background: activeTab === "chunks" ? "var(--bg-tertiary)" : "transparent",
            color: activeTab === "chunks" ? "var(--accent-purple)" : "var(--text-secondary)",
            fontSize: "0.8rem",
            fontWeight: 600,
            cursor: "pointer",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "4px",
            borderBottom: activeTab === "chunks" ? "2px solid var(--accent-purple)" : "none",
            transition: "all var(--transition-fast)",
          }}
        >
          <Database size={16} />
          <span>1. Chunks & Vectors</span>
        </button>

        <button
          onClick={() => setActiveTab("retrieval")}
          style={{
            padding: "14px",
            border: "none",
            background: activeTab === "retrieval" ? "var(--bg-tertiary)" : "transparent",
            color: activeTab === "retrieval" ? "var(--accent-cyan)" : "var(--text-secondary)",
            fontSize: "0.8rem",
            fontWeight: 600,
            cursor: "pointer",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "4px",
            borderBottom: activeTab === "retrieval" ? "2px solid var(--accent-cyan)" : "none",
            transition: "all var(--transition-fast)",
          }}
        >
          <Info size={16} />
          <span>2. Similarity Match</span>
        </button>

        <button
          onClick={() => setActiveTab("prompt")}
          style={{
            padding: "14px",
            border: "none",
            background: activeTab === "prompt" ? "var(--bg-tertiary)" : "transparent",
            color: activeTab === "prompt" ? "var(--text-primary)" : "var(--text-secondary)",
            fontSize: "0.8rem",
            fontWeight: 600,
            cursor: "pointer",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "4px",
            borderBottom: activeTab === "prompt" ? "2px solid var(--text-primary)" : "none",
            transition: "all var(--transition-fast)",
          }}
        >
          <Code size={16} />
          <span>3. Prompts & Answer</span>
        </button>
      </div>

      {/* Tab Panels */}
      <div style={{ padding: "20px", height: "calc(100% - 62px)", overflowY: "auto", display: "flex", flexDirection: "column", gap: "16px" }}>
        
        {/* TAB 1: CHUNKS & EMBEDDINGS VECTOR BARCODE */}
        {activeTab === "chunks" && (
          <>
            <div>
              <h4 style={{ fontSize: "0.95rem", color: "var(--text-primary)", marginBottom: "6px" }}>
                Document Semantic Chunking
              </h4>
              <p style={{ fontSize: "0.8rem", color: "var(--text-secondary)", lineHeight: 1.4 }}>
                The raw document text has been chunked based on your character limits.
              </p>
            </div>

            {chunksCount === 0 ? (
              <div style={{ color: "var(--text-muted)", fontSize: "0.85rem", textAlign: "center", padding: "40px 0" }}>
                No document chunks generated. Run the Ingestion step first.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                {/* Embeddings Barcode Visualizer */}
                {sampleVector.length > 0 && (
                  <div
                    className="glass-panel"
                    style={{
                      padding: "12px",
                      background: "rgba(0,0,0,0.25)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                        High-Dimensional Embedding Vector (Dim: {sampleVector.length})
                      </span>
                      <span style={{ fontSize: "0.7rem", color: "var(--accent-purple)" }}>
                        Chunk #1 Sample
                      </span>
                    </div>

                    {/* The Barcode Visual matrix */}
                    <div className="barcode-container">
                      <div className="barcode-row">
                        {sampleVector.map((val: number, idx: number) => (
                          <div
                            key={idx}
                            className="barcode-stripe"
                            style={{ background: getVectorStripeColor(val) }}
                            title={`Dim #${idx + 1}: ${val}`}
                          />
                        ))}
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.65rem", color: "var(--text-muted)" }}>
                        <span>Index 0</span>
                        <span>Hover lines to inspect values</span>
                        <span>Index {sampleVector.length - 1}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* List of text chunks */}
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                    Extracted Chunks ({chunksCount})
                  </span>
                  {state.chunks.slice(0, 3).map((chunk: any, i: number) => (
                    <div
                      key={chunk.id}
                      className="glass-panel"
                      style={{
                        padding: "10px 12px",
                        background: "rgba(255,255,255,0.02)",
                        fontSize: "0.8rem",
                        lineHeight: 1.4,
                        borderLeft: "3px solid var(--accent-purple)",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", color: "var(--accent-purple)", fontSize: "0.7rem", marginBottom: "6px", fontWeight: 600 }}>
                        <span>CHUNK #{chunk.index + 1}</span>
                        <span>{chunk.text.length} Chars</span>
                      </div>
                      <p style={{ color: "var(--text-secondary)" }}>{chunk.text}</p>
                    </div>
                  ))}
                  {chunksCount > 3 && (
                    <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", textAlign: "center", fontStyle: "italic" }}>
                      + {chunksCount - 3} more chunks generated...
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {/* TAB 2: RETRIEVAL SIMILARITY SCORES */}
        {activeTab === "retrieval" && (
          <>
            <div>
              <h4 style={{ fontSize: "0.95rem", color: "var(--text-primary)", marginBottom: "6px" }}>
                Semantic Search Rankings
              </h4>
              <p style={{ fontSize: "0.8rem", color: "var(--text-secondary)", lineHeight: 1.4 }}>
                Calculated Cosine Similarity score ranking of the document chunks closest to your query.
              </p>
            </div>

            {retrievedCount === 0 ? (
              <div style={{ color: "var(--text-muted)", fontSize: "0.85rem", textAlign: "center", padding: "40px 0" }}>
                No search results. Enter a query and run the Retrieval step.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                    Top-K Retrieval Scores (K = {state.topK})
                  </span>
                  
                  {state.retrievedContext.map((c: any, idx: number) => {
                    const similarityPct = Math.round(c.score * 100);
                    return (
                      <div
                        key={idx}
                        className="glass-panel"
                        style={{
                          padding: "12px",
                          background: "rgba(255,255,255,0.02)",
                          borderLeft: `3px solid var(--accent-cyan)`,
                          display: "flex",
                          flexDirection: "column",
                          gap: "8px",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span style={{ fontSize: "0.75rem", color: "var(--accent-cyan)", fontWeight: 600 }}>
                            RANK #{idx + 1}
                          </span>
                          
                          {/* Similarity Badge */}
                          <span
                            style={{
                              fontSize: "0.7rem",
                              padding: "2px 8px",
                              borderRadius: "10px",
                              background: "rgba(6, 182, 212, 0.15)",
                              color: "var(--accent-cyan)",
                              fontWeight: 600,
                            }}
                          >
                            Score: {c.score.toFixed(4)} ({similarityPct}%)
                          </span>
                        </div>

                        {/* Visual score bar */}
                        <div style={{ width: "100%", height: "4px", background: "rgba(0,0,0,0.3)", borderRadius: "2px", overflow: "hidden" }}>
                          <div
                            style={{
                              width: `${similarityPct}%`,
                              height: "100%",
                              background: "var(--accent-cyan)",
                            }}
                          />
                        </div>

                        <p style={{ fontSize: "0.8rem", color: "var(--text-secondary)", lineHeight: 1.4 }}>
                          &ldquo;{c.text}&rdquo;
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}

        {/* TAB 3: PROMPTS & GENERATION */}
        {activeTab === "prompt" && (
          <>
            <div>
              <h4 style={{ fontSize: "0.95rem", color: "var(--text-primary)", marginBottom: "6px" }}>
                Prompt Context & Generation
              </h4>
              <p style={{ fontSize: "0.8rem", color: "var(--text-secondary)", lineHeight: 1.4 }}>
                View the compiled prompt injected with retrieved text chunks and check Gemini&apos;s answer.
              </p>
            </div>

            {!state.query ? (
              <div style={{ color: "var(--text-muted)", fontSize: "0.85rem", textAlign: "center", padding: "40px 0" }}>
                Enter a question and run the pipeline to inspect prompts.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                {/* Compiled System Prompt */}
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                    Injected Prompt Template Sent to LLM
                  </span>
                  <div
                    style={{
                      background: "#080c14",
                      border: "1px solid var(--glass-border)",
                      padding: "10px",
                      borderRadius: "var(--radius-sm)",
                      fontSize: "0.75rem",
                      fontFamily: "monospace",
                      color: "var(--text-secondary)",
                      maxHeight: "120px",
                      overflowY: "auto",
                      whiteSpace: "pre-wrap",
                      lineHeight: 1.4
                    }}
                  >
                    {getCombinedPrompt()}
                  </div>
                </div>

                {/* Final Gemini Grounded Answer */}
                <div style={{ display: "flex", flexDirection: "column", gap: "6px", borderTop: "1px solid var(--glass-border)", paddingTop: "14px" }}>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                    Gemini 2.5 Flash Grounded Response
                  </span>
                  {state.generatedAnswer ? (
                    <div
                      className="glass-panel"
                      style={{
                        padding: "14px 16px",
                        background: "rgba(255,255,255,0.03)",
                        fontSize: "0.85rem",
                        lineHeight: 1.6,
                        color: "var(--text-primary)",
                      }}
                    >
                      <ReactMarkdown
                        components={{
                          h3: ({ node, ...props }) => <h3 style={{ fontSize: "1rem", color: "var(--accent-purple)", margin: "12px 0 6px" }} {...props} />,
                          p: ({ node, ...props }) => <p style={{ margin: "0 0 10px" }} {...props} />,
                          blockquote: ({ node, ...props }) => (
                            <blockquote
                              style={{
                                borderLeft: "3px solid var(--accent-cyan)",
                                paddingLeft: "10px",
                                color: "var(--text-secondary)",
                                background: "rgba(6, 182, 212, 0.05)",
                                margin: "10px 0",
                                padding: "8px 12px",
                                fontStyle: "italic",
                              }}
                              {...props}
                            />
                          ),
                        }}
                      >
                        {state.generatedAnswer}
                      </ReactMarkdown>
                    </div>
                  ) : (
                    <div style={{ color: "var(--text-muted)", fontSize: "0.8rem", fontStyle: "italic" }}>
                      Waiting for Generation Step execution...
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
