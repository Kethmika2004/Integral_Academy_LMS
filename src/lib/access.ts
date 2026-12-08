import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { redirect } from "@tanstack/react-router";
const identity = createServerFn({ method: "GET" }).handler(async () => {
  const { principal } = await import("../../server/api.mjs");
  setResponseHeader("Cache-Control", "private, no-store");
  return (await principal(getRequest())) ?? null;
});
const mfaState = createServerFn({ method: "GET" }).handler(async () => {
  const { principal } = await import("../../server/api.mjs");
  setResponseHeader("Cache-Control", "private, no-store");
  const req = getRequest();
  const active = await principal(req, true);
  if (active) return { state: "active" as const, role: active.role };
  const pending = await principal(req, false);
  if (pending) return { state: "pending" as const, role: pending.role };
  return { state: "none" as const };
});
export function protect(area: "student" | "admin") {
  return async () => {
    const account = await identity();
    if (!account) throw redirect({ to: "/login" });
    if ((area === "student") !== (account.role === "student"))
      throw redirect({ to: account.role === "student" ? "/student" : "/admin" });
    return { account };
  };
}
export function protectAny() {
  return async () => {
    const account = await identity();
    if (!account) throw redirect({ to: "/login" });
    return { account };
  };
}
export function protectMfa() {
  return async () => {
    const status = await mfaState();
    if (status.state === "active")
      throw redirect({ to: status.role === "student" ? "/student" : "/admin" });
    if (status.state !== "pending") throw redirect({ to: "/login" });
  };
}
