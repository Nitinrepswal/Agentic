import type { Metadata } from "next";
import "./globals.css";
import SessionProvider from "@/components/SessionProvider";

export const metadata: Metadata = {
  title: "Visual RAG Educational Workspace | Interactive Learning",
  description: "Learn how Retrieval-Augmented Generation (RAG) works step-by-step with interactive LangGraph nodes, vector embeddings, and Google Gemini.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <SessionProvider>
          {children}
        </SessionProvider>
      </body>
    </html>
  );
}
