import type { Role } from "@prisma/client";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHmac, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/prisma";

export const SESSION_COOKIE_NAME = "lst_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 14; // 14 days absolute max
export const INACTIVITY_TIMEOUT_SECONDS = 5 * 60; // 5 minutes idle timeout

export interface SessionPayload {
  userId: string;
  username: string;
  role: Role;
  tokenVersion: number;
  lastActivity: number;
  exp: number;
}

export interface AuthenticatedUser {
  id: string;
  username: string;
  role: Role;
}

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET environment variable must be set (min 16 chars).");
    }
    return "dev-only-insecure-secret-change-in-production";
  }
  return secret;
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + "=".repeat(padLen), "base64").toString("utf8");
}

function sign(data: string): string {
  return base64UrlEncode(
    createHmac("sha256", getAuthSecret()).update(data).digest()
  );
}

export function createSessionToken(
  user: {
    id: string;
    username: string;
    role: Role;
    tokenVersion: number;
  },
  options?: { nowSeconds?: number; exp?: number }
): string {
  const now = options?.nowSeconds ?? Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    userId: user.id,
    username: user.username,
    role: user.role,
    tokenVersion: user.tokenVersion,
    lastActivity: now,
    exp: options?.exp ?? now + SESSION_DURATION_SECONDS,
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const signature = sign(encoded);
  return `${encoded}.${signature}`;
}

export function verifySessionToken(
  token: string | undefined,
  nowSeconds?: number
): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const expected = sign(encoded);
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(base64UrlDecode(encoded)) as SessionPayload;
    if (
      typeof payload.userId !== "string" ||
      typeof payload.username !== "string" ||
      (payload.role !== "USER" && payload.role !== "ADMIN") ||
      typeof payload.tokenVersion !== "number" ||
      typeof payload.lastActivity !== "number" ||
      typeof payload.exp !== "number"
    ) {
      return null;
    }

    const now = nowSeconds ?? Math.floor(Date.now() / 1000);
    if (payload.exp <= now) {
      return null;
    }
    if (now - payload.lastActivity > INACTIVITY_TIMEOUT_SECONDS) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export async function setSessionCookie(
  user: {
    id: string;
    username: string;
    role: Role;
    tokenVersion: number;
  },
  options?: { exp?: number }
): Promise<void> {
  const token = createSessionToken(user, options);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: INACTIVITY_TIMEOUT_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

/**
 * Verifies signature, inactivity timeout (5 min), AND cross-checks the database
 * for current role and tokenVersion (so password resets immediately revoke old sessions).
 */
export async function getSessionUserWithMeta(): Promise<{
  user: AuthenticatedUser;
  tokenVersion: number;
  exp: number;
} | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      username: true,
      role: true,
      tokenVersion: true,
    },
  });

  if (!user) return null;
  if (user.tokenVersion !== payload.tokenVersion) return null;

  return {
    user: {
      id: user.id,
      username: user.username,
      role: user.role,
    },
    tokenVersion: user.tokenVersion,
    exp: payload.exp,
  };
}

export async function getSessionUser(): Promise<AuthenticatedUser | null> {
  const meta = await getSessionUserWithMeta();
  return meta ? meta.user : null;
}

/** Server Component guard: requires a valid signed-in user (either role). */
export async function requireUserPage(): Promise<AuthenticatedUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

/** Server Component guard: strictly requires ADMIN role. */
export async function requireAdminPage(): Promise<AuthenticatedUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/");
  return user;
}
