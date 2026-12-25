import { loadServerEnv } from "./env-loader.mjs";
import { homedir } from "node:os";
import { resolve, join } from "node:path";
import { readFileSync } from "node:fs";
import postgres from "postgres";
loadServerEnv();
export const directory = resolve(
  process.env.IA_LOCAL_DIR || join(homedir(), ".integral-academy-local"),
);
export function database(name = process.env.IA_PG_DATABASE || "integral") {
  loadServerEnv();
  const config = JSON.parse(readFileSync(join(directory, "database.json"), "utf8"));
  return postgres({
    host: "127.0.0.1",
    port: config.port,
    username: "academy",
    database: name,
    password: config.password,
    max: 5,
    onnotice: () => {},
  });
}
