import type postgres from "postgres";
export const directory: string;
export function database(name?: string): ReturnType<typeof postgres>;
