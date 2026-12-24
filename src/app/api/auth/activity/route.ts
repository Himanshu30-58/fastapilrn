import { NextResponse } from "next/server";
import {
  clearSessionCookie,
  getSessionUserWithMeta,
  INACTIVITY_TIMEOUT_SECONDS,
  setSessionCookie,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Slides the server-side `lastActivity` window forward on real user interaction.
 * If the session has already been idle > 5 minutes (or revoked), clears the
 * cookie and returns 401 so the client redirects immediately to /login.
 */
export async function POST() {
  const meta = await getSessionUserWithMeta();
  if (!meta) {
    await clearSessionCookie();
    return NextResponse.json(
      { error: "Session expired due to inactivity." },
      { status: 401 }
    );
  }

  await setSessionCookie(
    {
      id: meta.user.id,
      username: meta.user.username,
      role: meta.user.role,
      tokenVersion: meta.tokenVersion,
    },
    { exp: meta.exp }
  );

  return NextResponse.json({
    ok: true,
    timeoutSeconds: INACTIVITY_TIMEOUT_SECONDS,
  });
}
