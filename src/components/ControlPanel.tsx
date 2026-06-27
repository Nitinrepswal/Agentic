"use client";

import React, { useState } from "react";
import { Upload, ArrowRight, Play, RefreshCw, HelpCircle, FileText, ChevronRight } from "lucide-react";

// Preloaded educational document templates
const DOCUMENTS_TEMPLATES = [
  {
    id: "rag_paradigm",
    name: "The RAG Paradigm.txt",
    text: `Retrieval-Augmented Generation (RAG) is a technique that optimizes the output of a Large Language Model (LLM) by referencing an authoritative knowledge base outside of its training data before generating a response. 

Standard LLMs are trained on vast amounts of data, but this data is static. It does not include private documents or real-time information. RAG solves this limitation by introducing a two-step process:
1. Retrieval: When a query is received, the system searches a vector database to find documents that match the user's request.
2. Generation: The retrieved documents are combined with the user's original query and sent as context to the LLM, which synthesizes a grounded answer.

This architecture reduces hallucinations, improves factuality, and allows the model to reference its sources. In educational environments, RAG demonstrates how high-dimensional semantic spaces can align queries with correct answers.`
  },
  {
    id: "vector_spaces",
    name: "Vector Spaces & Embeddings.txt",
    text: `Vector Embeddings are numerical representations of concepts, words, or documents in a high-dimensional space. By converting text into arrays of floating-point numbers (e.g., 768 or 1536 dimensions), we represent their semantic meaning.

When two pieces of text are semantically similar, their corresponding vectors sit close to each other in this space. We measure this closeness using Cosine Similarity, which computes the angle between the two vectors:
Cosine Similarity = (A . B) / (||A|| * ||B||)

If the vectors are normalized, their dot product is equivalent to the cosine similarity. 
In a RAG workflow:
- The Retrieval Agent embeds the query string into a vector.
- The Agent queries a vector database (like Pinecone) using this vector.
- The vector database ranks stored document chunks by their cosine similarity to the query, returning the closest matches. This allows the system to find relevant information without relying on exact word matches.`
  },
  {
    id: "langgraph_agents",
    name: "LangGraph Orchestration.txt",
    text: `LangGraph is a library designed for building stateful, multi-actor applications with LLMs. Unlike simple chain-of-thought models, LangGraph allows developers to model agent behaviors as a graph composed of Nodes and Edges.

Key concepts in LangGraph include:
1. State: A shared data structure (e.g., GraphAnnotation) that represents the current memory of the workspace. Every node can read and write to this state.
2. Nodes: Functions or agents (e.g., Ingestion Agent, Retrieval Agent) that perform actions on the state.
3. Edges: Control routes that determine which node executes next. Conditional edges use decisions (logic) to route state dynamically.
4. Human-In-The-Loop (HITL): The ability to interrupt graph execution, return state to the user, and wait for human input or parameter updates before resuming. This makes LangGraph ideal for educational playgrounds where users inspect variables at each step.`
  }
];

interface ControlPanelProps {
  state: any;
  onStateChange: (newState: any) => void;
  onStepRun: (action: "run" | "reset") => Promise<void>;
  loading: boolean;
}

export default function ControlPanel({ state, onStateChange, onStepRun, loading }: ControlPanelProps) {
  const [selectedTemplate, setSelectedTemplate] = useState("rag_paradigm");
  const [customText, setCustomText] = useState("");
  const [fileError, setFileError] = useState("");

  const handleTemplateChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedTemplate(val);
    if (val !== "custom") {
      const doc = DOCUMENTS_TEMPLATES.find(d => d.id === val);
      if (doc) {
        onStateChange({
          ...state,
          documentName: doc.name,
          documentText: doc.text,
          chunks: [],
          sampleEmbedding: [],
          retrievedContext: [],
          generatedAnswer: "",
          currentStep: "idle",
        });
      }
    } else {
      onStateChange({
        ...state,
        documentName: "Custom Document.txt",
        documentText: customText,
        chunks: [],
        sampleEmbedding: [],
        retrievedContext: [],
        generatedAnswer: "",
        currentStep: "idle",
      });
    }
  };

  const handleCustomTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value;
    setCustomText(text);
    if (selectedTemplate === "custom") {
      onStateChange({
        ...state,
        documentText: text,
        chunks: [],
        sampleEmbedding: [],
        retrievedContext: [],
        generatedAnswer: "",
        currentStep: "idle",
      });
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError("");
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== "text/plain" && !file.name.endsWith(".txt") && !file.name.endsWith(".md")) {
      setFileError("Only text files (.txt, .md) are supported.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setSelectedTemplate("custom");
      setCustomText(text);
      onStateChange({
        ...state,
        documentName: file.name,
        documentText: text,
        chunks: [],
        sampleEmbedding: [],
        retrievedContext: [],
        generatedAnswer: "",
        currentStep: "idle",
      });
    };
    reader.readAsText(file);
  };

  const getNextStepName = () => {
    if (!state.documentText) return "Upload Document";
    if (state.chunks.length === 0) return "Run Ingestion Agent";
    if (!state.query) return "Enter a Question";
    if (state.retrievedContext.length === 0) return "Run Retrieval Agent";
    if (!state.generatedAnswer) return "Run Generation Agent";
    return "Workflow Complete";
  };

  const isNextStepDisabled = () => {
    if (loading) return true;
    if (!state.documentText) return true;
    if (state.chunks.length > 0 && !state.query) return true;
    if (state.generatedAnswer) return true; // Already finished
    return false;
  };

  return (
    <div className="dashboard-panel" style={{ gap: "20px" }}>
      {/* 1. Document Input Source */}
      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        <h3 style={{ fontSize: "1rem", color: "var(--text-primary)" }}>1. Document Source</h3>
        
        <select
          value={selectedTemplate}
          onChange={handleTemplateChange}
          className="input-field"
          style={{ cursor: "pointer" }}
        >
          {DOCUMENTS_TEMPLATES.map(t => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
          <option value="custom">✍️ Custom text / Upload file</option>
        </select>

        {selectedTemplate === "custom" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "4px" }}>
            {/* File Uploader */}
            <div
              style={{
                border: "1px dashed var(--glass-border)",
                borderRadius: "var(--radius-sm)",
                padding: "12px",
                textAlign: "center",
                background: "rgba(0,0,0,0.15)",
                cursor: "pointer",
                position: "relative"
              }}
            >
              <Upload size={18} style={{ color: "var(--accent-cyan)", marginBottom: "4px" }} />
              <p style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                Drag & Drop or Click to upload .txt/.md file
              </p>
              <input
                type="file"
                accept=".txt,.md"
                onChange={handleFileUpload}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  height: "100%",
                  opacity: 0,
                  cursor: "pointer"
                }}
              />
            </div>
            {fileError && <p style={{ fontSize: "0.75rem", color: "var(--error)" }}>{fileError}</p>}

            {/* Custom Text Area */}
            <textarea
              className="input-field"
              rows={5}
              placeholder="Paste your learning text here..."
              value={customText}
              onChange={handleCustomTextChange}
              style={{ resize: "vertical", fontSize: "0.85rem" }}
            />
          </div>
        )}
      </div>

      {/* 2. RAG Hyperparameters Slider */}
      <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <h3 style={{ fontSize: "1rem", color: "var(--text-primary)" }}>2. RAG Parameters</h3>
          <span title="Adjust parameters to see how chunking and search results change in real time." style={{ display: "inline-flex", cursor: "help" }}>
            <HelpCircle size={14} style={{ color: "var(--text-muted)" }} />
          </span>
        </div>

        {/* Chunk Size */}
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", color: "var(--text-secondary)", marginBottom: "4px" }}>
            <span>Chunk Size</span>
            <span style={{ color: "var(--accent-purple)", fontWeight: 600 }}>{state.chunkSize} chars</span>
          </div>
          <input
            type="range"
            min="200"
            max="1200"
            step="50"
            value={state.chunkSize}
            onChange={(e) => onStateChange({ ...state, chunkSize: parseInt(e.target.value), chunks: [], sampleEmbedding: [], retrievedContext: [], generatedAnswer: "", currentStep: "idle" })}
            style={{ width: "100%", accentColor: "var(--accent-purple)" }}
          />
        </div>

        {/* Chunk Overlap */}
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", color: "var(--text-secondary)", marginBottom: "4px" }}>
            <span>Chunk Overlap</span>
            <span style={{ color: "var(--accent-purple)", fontWeight: 600 }}>{state.chunkOverlap} chars</span>
          </div>
          <input
            type="range"
            min="0"
            max="250"
            step="10"
            value={state.chunkOverlap}
            onChange={(e) => onStateChange({ ...state, chunkOverlap: parseInt(e.target.value), chunks: [], sampleEmbedding: [], retrievedContext: [], generatedAnswer: "", currentStep: "idle" })}
            style={{ width: "100%", accentColor: "var(--accent-purple)" }}
          />
        </div>

        {/* Top K */}
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", color: "var(--text-secondary)", marginBottom: "4px" }}>
            <span>Retrieval Count (k)</span>
            <span style={{ color: "var(--accent-cyan)", fontWeight: 600 }}>{state.topK} chunks</span>
          </div>
          <input
            type="range"
            min="1"
            max="5"
            step="1"
            value={state.topK}
            onChange={(e) => onStateChange({ ...state, topK: parseInt(e.target.value), retrievedContext: [], generatedAnswer: "", currentStep: state.chunks.length > 0 ? "retrieval" : "idle" })}
            style={{ width: "100%", accentColor: "var(--accent-cyan)" }}
          />
        </div>
      </div>

      {/* 3. Query Panel */}
      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        <h3 style={{ fontSize: "1rem", color: "var(--text-primary)" }}>3. Question / Query</h3>
        <input
          type="text"
          placeholder="Ask a question about the document..."
          value={state.query}
          onChange={(e) => onStateChange({ ...state, query: e.target.value, retrievedContext: [], generatedAnswer: "", currentStep: state.chunks.length > 0 ? "retrieval" : "idle" })}
          className="input-field"
          style={{ fontSize: "0.85rem" }}
          disabled={state.chunks.length === 0}
        />
        {state.chunks.length === 0 && (
          <p style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
            ⚠️ Ingest the document first to unlock questions.
          </p>
        )}
      </div>

      {/* 4. Controls Actions */}
      <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "auto", borderTop: "1px solid var(--glass-border)", paddingTop: "14px" }}>
        <button
          className="btn-primary"
          style={{ width: "100%" }}
          onClick={() => onStepRun("run")}
          disabled={isNextStepDisabled()}
        >
          {loading ? (
            <RefreshCw className="glow-pulsing" size={18} style={{ animation: "spin 1.5s infinite linear" }} />
          ) : (
            <Play size={18} />
          )}
          <span>{loading ? "Executing Node..." : getNextStepName()}</span>
        </button>

        <button
          className="btn-secondary"
          onClick={() => onStepRun("reset")}
          disabled={loading || state.currentStep === "idle"}
          style={{ width: "100%" }}
        >
          <RefreshCw size={14} />
          <span>Reset Playground</span>
        </button>
      </div>
      
      {/* Spinner animation hack */}
      <style jsx global>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
