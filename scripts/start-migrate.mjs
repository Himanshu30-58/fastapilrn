import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

/**
 * Resolves the direct (non-pooled) PostgreSQL URL for `prisma migrate deploy`.
 *
 * Neon's `-pooler` endpoints run PgBouncer in transaction mode, which does not
 * reliably support Prisma's session-level `pg_advisory_lock` during migrations
 * (causing P1002 timeouts on Render deploys).
 *
 * Priority:
 *  1. Explicit `DIRECT_URL` environment variable (if set)
 *  2. Auto-derived direct Neon host (`ep-xxx-pooler.*.neon.tech` -> `ep-xxx.*.neon.tech`)
 *  3. Existing `DATABASE_URL` untouched
 */
function resolveMigrationDatabaseUrl() {
  if (process.env.DIRECT_URL && process.env.DIRECT_URL.trim() !== "") {
    return { url: process.env.DIRECT_URL.trim(), source: "DIRECT_URL" };
  }

  const raw = process.env.DATABASE_URL || "";
  if (!raw) {
    return { url: "", source: "missing" };
  }

  try {
    const parsed = new URL(raw);
    if (
      parsed.hostname.includes("-pooler.") &&
      parsed.hostname.endsWith(".neon.tech")
    ) {
      parsed.hostname = parsed.hostname.replace("-pooler.", ".");
      parsed.searchParams.delete("pgbouncer");
      return { url: parsed.toString(), source: "neon-direct-derived" };
    }
  } catch {
    // Fall back to raw DATABASE_URL if parsing fails
  }

  return { url: raw, source: "DATABASE_URL" };
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const { url, source } = resolveMigrationDatabaseUrl();
  if (!url) {
    console.error("[start-migrate] DATABASE_URL is not set.");
    process.exit(1);
  }

  console.log(`[start-migrate] Running prisma migrate deploy using ${source}...`);

  const prismaBin = resolve("node_modules/prisma/build/index.js");
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const disableAdvisoryLock = attempt > 1;
    if (disableAdvisoryLock) {
      console.warn(
        `[start-migrate] Retrying with PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=1 (attempt ${attempt}/${maxAttempts})...`
      );
    }

    const result = spawnSync(process.execPath, [prismaBin, "migrate", "deploy"], {
      stdio: "inherit",
      env: {
        ...process.env,
        DATABASE_URL: url,
        ...(disableAdvisoryLock
          ? { PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK: "1" }
          : {}),
      },
    });

    if (result.status === 0) {
      console.log("[start-migrate] Migrations up to date.");
      return;
    }

    if (attempt < maxAttempts) {
      const delayMs = attempt * 3000;
      console.warn(
        `[start-migrate] Attempt ${attempt}/${maxAttempts} failed (exit ${result.status}). Retrying in ${delayMs / 1000}s...`
      );
      await sleep(delayMs);
    } else {
      console.error(
        `[start-migrate] Migrations failed after ${maxAttempts} attempts.`
      );
      process.exit(result.status ?? 1);
    }
  }
}

main().catch((err) => {
  console.error("[start-migrate] Unexpected error:", err);
  process.exit(1);
});
