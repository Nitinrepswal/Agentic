import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../auth/[...nextauth]/route";
import prisma from "@/lib/prisma";
import { runRagGraph, getExecutionMode } from "@/lib/rag/graph";

// Run RAG LangGraph step or save session
export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const userId = (session.user as any).id;

    const { action, state, sessionId, sessionName } = await request.json();

    if (action === "run") {
      if (!state) {
        return NextResponse.json({ error: "Missing state object" }, { status: 400 });
      }

      // Run the graph for one step
      const updatedState = await runRagGraph(state, userId);

      // Programmatically update user progress milestones in database based on step transitions
      const updates: Array<{ milestoneId: string; completed: boolean }> = [];
      
      // Ingestion completed (now currentStep is retrieval)
      if (updatedState.chunks && updatedState.chunks.length > 0) {
        updates.push(
          { milestoneId: "ingest_doc", completed: true },
          { milestoneId: "inspect_embeddings", completed: true }
        );
      }
      
      // Retrieval completed (now currentStep is generation)
      if (updatedState.retrievedContext && updatedState.retrievedContext.length > 0) {
        updates.push(
          { milestoneId: "run_query", completed: true },
          { milestoneId: "inspect_retrieval", completed: true }
        );
      }
      
      // Generation completed (now currentStep is completed)
      if (updatedState.generatedAnswer && updatedState.generatedAnswer.length > 0) {
        updates.push({ milestoneId: "complete_rag", completed: true });
      }

      // Check if user changed parameters from defaults (chunkSize !== 500 or topK !== 3)
      if (state.chunkSize !== 500 || state.topK !== 3) {
        updates.push({ milestoneId: "tweak_params", completed: true });
      }

      // Perform batch updates to database if we have completed milestones
      if (updates.length > 0) {
        await prisma.$transaction(
          updates.map((up) =>
            prisma.progress.updateMany({
              where: { userId, milestoneId: up.milestoneId },
              data: { completed: up.completed, completedAt: new Date() },
            })
          )
        );
      }

      // Get execution mode details to return to the client
      const executionDetails = getExecutionMode();

      return NextResponse.json({
        state: updatedState,
        mode: executionDetails
      });
    }

    if (action === "save") {
      if (!state || !sessionName) {
        return NextResponse.json({ error: "Missing state or sessionName" }, { status: 400 });
      }

      const stateJson = JSON.stringify(state);
      
      let savedSession;
      if (sessionId) {
        // Update existing session
        savedSession = await prisma.ragSession.update({
          where: { id: sessionId, userId },
          data: {
            sessionName,
            documentName: state.documentName || "Unknown Doc",
            documentText: state.documentText || "",
            query: state.query || "",
            answer: state.generatedAnswer || "",
            stateJson,
          },
        });
      } else {
        // Create new session
        savedSession = await prisma.ragSession.create({
          data: {
            userId,
            sessionName,
            documentName: state.documentName || "Unknown Doc",
            documentText: state.documentText || "",
            query: state.query || "",
            answer: state.generatedAnswer || "",
            stateJson,
          },
        });
      }

      return NextResponse.json({ message: "Session saved successfully", session: savedSession });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error: any) {
    console.error("RAG API error:", error);
    return NextResponse.json({ error: error.message || "Failed to process request" }, { status: 500 });
  }
}

// Get saved RAG sessions
export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const userId = (session.user as any).id;

    const sessions = await prisma.ragSession.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
    });

    const mode = getExecutionMode();

    return NextResponse.json({ sessions, isMock: mode.isMock });
  } catch (error: any) {
    console.error("GET RAG sessions error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// Delete saved session
export async function DELETE(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const userId = (session.user as any).id;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Missing session ID" }, { status: 400 });
    }

    await prisma.ragSession.delete({
      where: { id, userId },
    });

    return NextResponse.json({ message: "Session deleted successfully" });
  } catch (error: any) {
    console.error("DELETE session error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
