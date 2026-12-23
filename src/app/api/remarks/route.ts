import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { remarkCreateSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = remarkCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid remark." },
        { status: 400 }
      );
    }

    const entry = await prisma.entry.findUnique({
      where: { id: parsed.data.entryId },
      select: { id: true },
    });
    if (!entry) {
      return NextResponse.json({ error: "Entry not found." }, { status: 404 });
    }

    const remark = await prisma.remark.create({
      data: {
        entryId: entry.id,
        userId: user.id,
        message: parsed.data.message,
        status: "PENDING",
      },
      select: {
        id: true,
        message: true,
        status: true,
        adminNote: true,
        createdAt: true,
        resolvedAt: true,
      },
    });

    return NextResponse.json(
      {
        remark: {
          ...remark,
          createdAt: remark.createdAt.toISOString(),
          resolvedAt: null,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create remark error:", error);
    return NextResponse.json(
      { error: "Could not send remark. Please try again." },
      { status: 500 }
    );
  }
}
