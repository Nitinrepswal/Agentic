import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";

export async function POST(request: Request) {
  try {
    const { email, password, name } = await request.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { email }
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "User already exists with this email" },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.$transaction(async (tx) => {
      const u = await tx.user.create({
        data: {
          email,
          password: hashedPassword,
          name
        }
      });

      await tx.profile.create({
        data: {
          userId: u.id,
          settings: JSON.stringify({
            defaultChunkSize: 500,
            defaultChunkOverlap: 50,
            defaultK: 3
          })
        }
      });

      const milestones = [
        { milestoneId: "auth_registered", title: "Create your student account" },
        { milestoneId: "ingest_doc", title: "Upload and chunk your first document" },
        { milestoneId: "inspect_embeddings", title: "Inspect the generated embedding vectors" },
        { milestoneId: "run_query", title: "Ask a question about your document" },
        { milestoneId: "inspect_retrieval", title: "Inspect retrieved chunks and similarity scores" },
        { milestoneId: "tweak_params", title: "Tweak chunk size or top-k settings and run again" },
        { milestoneId: "complete_rag", title: "Generate a grounded response from Gemini" }
      ];

      for (const m of milestones) {
        await tx.progress.create({
          data: {
            userId: u.id,
            milestoneId: m.milestoneId,
            title: m.title,
            completed: m.milestoneId === "auth_registered"
          }
        });
      }

      return u;
    });

    return NextResponse.json(
      { message: "User registered successfully", userId: user.id },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Signup error:", error);
    return NextResponse.json(
      { error: error.message || "An unexpected error occurred during signup" },
      { status: 500 }
    );
  }
}
