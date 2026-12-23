import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getTodayIST, isValidDateString } from "@/lib/dates";
import { getUserDayData } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const dateParam = searchParams.get("date");
  const date = dateParam && isValidDateString(dateParam) ? dateParam : getTodayIST();

  const lobbies = await getUserDayData(date);
  return NextResponse.json({ date, lobbies });
}
