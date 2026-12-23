import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { getSessionUser, setSessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const changeOwnPasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required."),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters.")
    .max(128, "Password is too long."),
});

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = changeOwnPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid password update." },
        { status: 400 }
      );
    }

    const admin = await prisma.user.findUnique({ where: { id: session.id } });
    if (!admin) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    const ok = await bcrypt.compare(
      parsed.data.currentPassword,
      admin.passwordHash
    );
    if (!ok) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
    const updated = await prisma.user.update({
      where: { id: admin.id },
      data: {
        passwordHash,
        tokenVersion: { increment: 1 },
      },
      select: {
        id: true,
        username: true,
        role: true,
        tokenVersion: true,
      },
    });

    await setSessionCookie(updated);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Change admin password error:", error);
    return NextResponse.json(
      { error: "Could not change password." },
      { status: 500 }
    );
  }
}
