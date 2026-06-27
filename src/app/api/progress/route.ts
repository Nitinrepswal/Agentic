import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../auth/[...nextauth]/route";
import prisma from "@/lib/prisma";

// Get user progress list
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const userId = (session.user as any).id;

    const progress = await prisma.progress.findMany({
      where: { userId },
      orderBy: { completedAt: "asc" }
    });

    return NextResponse.json({ progress });
  } catch (error: any) {
    console.error("GET progress error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// Reset all progress checklists (except account registration)
export async function POST() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const userId = (session.user as any).id;

    await prisma.progress.updateMany({
      where: {
        userId,
        milestoneId: { not: "auth_registered" }
      },
      data: {
        completed: false,
      }
    });

    const progress = await prisma.progress.findMany({
      where: { userId },
      orderBy: { completedAt: "asc" }
    });

    return NextResponse.json({ message: "Progress reset successfully", progress });
  } catch (error: any) {
    console.error("POST progress error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
