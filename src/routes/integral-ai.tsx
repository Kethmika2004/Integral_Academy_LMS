import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { StudentShell } from "@/components/ia/StudentShell";
import { IntegralAiWorkspace } from "@/components/ia/IntegralAiWorkspace";
import { call, type Viewer } from "@/lib/client";

export const Route = createFileRoute("/integral-ai")({
  component: IntegralAiPage,
});

function IntegralAiPage() {
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [initialThreadId, setInitialThreadId] = useState<number | null>(null);
  const [initialPrompt, setInitialPrompt] = useState("");
  const [initialPostId, setInitialPostId] = useState<number | null>(null);
  const [initialDailyQ, setInitialDailyQ] = useState<number | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tid = Number(params.get("thread") || 0);
    if (Number.isSafeInteger(tid) && tid > 0) setInitialThreadId(tid);
    const pid = Number(params.get("post") || 0);
    if (Number.isSafeInteger(pid) && pid > 0) setInitialPostId(pid);
    const dqid = Number(params.get("daily") || 0);
    if (Number.isSafeInteger(dqid) && dqid > 0) setInitialDailyQ(dqid);
    const q = params.get("prompt");
    if (q) setInitialPrompt(q);

    call<Viewer>("me")
      .then(() => setAuthorized(true))
      .catch(() => {
        setAuthorized(false);
        window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      });
  }, []);

  if (authorized === null) {
    return (
      <StudentShell fullViewport>
        <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
          Loading Integral AI...
        </div>
      </StudentShell>
    );
  }

  if (!authorized) return null;

  return (
    <StudentShell fullViewport>
      <div className="h-full w-full min-h-0 overflow-hidden">
        <IntegralAiWorkspace
          initialThreadId={initialThreadId}
          initialPostId={initialPostId}
          initialDailyQuestionId={initialDailyQ}
          initialPrompt={initialPrompt}
        />
      </div>
    </StudentShell>
  );
}
