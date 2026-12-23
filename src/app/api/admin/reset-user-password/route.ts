import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { passwordResetSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const admin = await getSessionUser();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (admin.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = passwordResetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid password." },
        { status: 400 }
      );
    }

    const targetUser = await prisma.user.findFirst({
      where: { role: "USER" },
      select: { id: true, username: true },
    });
    if (!targetUser) {
      return NextResponse.json(
        { error: "No user account found." },
        { status: 404 }
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
    await prisma.user.update({
      where: { id: targetUser.id },
      data: {
        passwordHash,
        // Increment tokenVersion so any active session on the user's phone signs out immediately
        tokenVersion: { increment: 1 },
      },
    });

    return NextResponse.json({
      ok: true,
      username: targetUser.username,
    });
  } catch (error) {
    console.error("Reset user password error:", error);
    return NextResponse.json(
      { error: "Could not reset user password." },
      { status: 500 }
    );
  }
}
