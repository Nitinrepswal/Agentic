"use client";

import { signOut, useSession } from "next-auth/react";
import { LogOut, User, Cpu, Sparkles } from "lucide-react";

interface HeaderProps {
  isMock: boolean;
}

export default function Header({ isMock }: HeaderProps) {
  const { data: session } = useSession();

  return (
    <header
      className="glass-panel"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "12px 24px",
        height: "64px",
        borderRadius: 0,
        borderLeft: "none",
        borderRight: "none",
        borderTop: "none",
        zIndex: 100,
        position: "sticky",
        top: 0,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <div
          style={{
            padding: "8px",
            borderRadius: "8px",
            background: "linear-gradient(135deg, var(--accent-purple), var(--accent-cyan))",
            color: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Cpu size={20} />
        </div>
        <div>
          <h1 style={{ fontSize: "1.15rem", fontWeight: 700, color: "var(--text-primary)" }}>
            Visual RAG Playground
          </h1>
          <p style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
            LangGraph RAG Pedagogical Workspace
          </p>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
        {/* Environment Status Badge */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            padding: "6px 12px",
            borderRadius: "20px",
            fontSize: "0.8rem",
            fontWeight: 500,
            background: isMock ? "rgba(245, 158, 11, 0.1)" : "rgba(16, 185, 129, 0.1)",
            border: `1px solid ${isMock ? "rgba(245, 158, 11, 0.25)" : "rgba(16, 185, 129, 0.25)"}`,
            color: isMock ? "var(--warning)" : "var(--success)",
          }}
        >
          <Sparkles size={14} />
          <span>Mode: {isMock ? "Local Sandbox (Demo)" : "Pinecone + Gemini (Live)"}</span>
        </div>

        {/* User profile dropdown / actions */}
        {session?.user && (
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <div
                style={{
                  width: "32px",
                  height: "32px",
                  borderRadius: "50%",
                  background: "var(--bg-tertiary)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  border: "1px solid var(--glass-border)",
                  color: "var(--accent-cyan)",
                }}
              >
                <User size={16} />
              </div>
              <span style={{ fontSize: "0.85rem", color: "var(--text-primary)", fontWeight: 500 }}>
                {session.user.name || session.user.email}
              </span>
            </div>

            <button
              onClick={() => signOut({ callbackUrl: "/auth/signin" })}
              className="btn-secondary"
              style={{
                padding: "8px 12px",
                fontSize: "0.85rem",
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
              title="Sign Out"
            >
              <LogOut size={16} />
              <span>Exit</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
