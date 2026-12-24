import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { remarkResolveSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = remarkResolveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid remark update." },
        { status: 400 }
      );
    }

    const existing = await prisma.remark.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Remark not found." }, { status: 404 });
    }

    const updated = await prisma.remark.update({
      where: { id },
      data: {
        status: parsed.data.status,
        adminNote: parsed.data.adminNote || null,
        resolvedAt: new Date(),
        resolvedById: user.id,
      },
      select: {
        id: true,
        status: true,
        adminNote: true,
        resolvedAt: true,
      },
    });

    return NextResponse.json({ remark: updated });
  } catch (error) {
    console.error("Resolve remark error:", error);
    return NextResponse.json(
      { error: "Could not update remark status." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;

  try {
    const existing = await prisma.remark.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Remark not found." }, { status: 404 });
    }

    await prisma.remark.delete({ where: { id } });
    return NextResponse.json({ ok: true, deletedId: id });
  } catch (error) {
    console.error("Delete remark error:", error);
    return NextResponse.json(
      { error: "Could not delete remark." },
      { status: 500 }
    );
  }
}
