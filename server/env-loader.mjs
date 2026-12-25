// Server-only, zero-dependency .env loader (never exposes, logs, or commits secrets).
// Loads process.env entries from project-root .env only when not already set in process.env,
// and skips auto-loading during Vitest unit tests so test suites remain fully isolated.

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

let loaded = false;

export function loadServerEnv({ force = false } = {}) {
  if (loaded && !force) return { loaded: true, keysAdded: 0 };
  if (process.env.VITEST && !force) return { loaded: false, keysAdded: 0 };

  const candidates = [
    resolve(process.cwd(), ".env"),
    resolve(process.cwd(), "..", ".env"),
    resolve(process.cwd(), "..", "..", ".env"),
  ];

  let envPath = null;
  for (const p of candidates) {
    if (existsSync(p)) {
      envPath = p;
      break;
    }
  }
  loaded = true;
  if (!envPath) return { loaded: false, keysAdded: 0 };

  let keysAdded = 0;
  try {
    const raw = readFileSync(envPath, "utf8");
    for (const rawLine of raw.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim().replace(/^export\s+/, "");
      if (!/^[A-Z0-9_]+$/i.test(key)) continue;
      if (process.env[key] !== undefined && String(process.env[key]).trim() !== "") continue;
      let val = line.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"') && val.length >= 2) ||
        (val.startsWith("'") && val.endsWith("'") && val.length >= 2)
      ) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
      keysAdded += 1;
    }
  } catch {
    // Fail closed without logging sensitive file contents
  }
  return { loaded: true, keysAdded };
}

loadServerEnv();
