import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CheckCircle2, Lightbulb, Lock } from "lucide-react";
import { AcademyAvatar } from "@/components/ia/bits";
import { DemoLayout } from "@/components/ia/DemoLayout";
import { RichTex } from "@/components/ia/Tex";
import { useWords } from "@/components/ia/Forms";
import { call, type PublicPostResponse } from "@/lib/client";

// Neutral preview metadata so restricted or hidden links NEVER leak private titles or topics!
export const Route = createFileRoute("/p/$postId")({
  head: () => ({
    meta: [
      { title: "Integral Academy · Mathematics Discussion" },
      { name: "description", content: "Open Integral Academy to view public mathematics challenges or sign in for academy discussions." },
      { property: "og:title", content: "Integral Academy" },
      { property: "og:description", content: "A/L Combined Mathematics learning platform." },
    ],
  }),
  component: SharedPostPage,
});

function SharedPostPage() {
  const { postId } = Route.useParams();
  const w = useWords();
  const [result, setResult] = useState<PublicPostResponse | null>(null);
  const [errorCode, setErrorCode] = useState<string>("");
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);

  useEffect(() => {
    let active = true;
    call<PublicPostResponse>("public-post?id=" + encodeURIComponent(postId))
      .then((res) => {
        if (active) {
          setResult(res);
          setErrorCode("");
        }
      })
      .catch((e) => {
        if (active) setErrorCode(e instanceof Error ? e.message : "missing");
      });
    return () => {
      active = false;
    };
  }, [postId]);

  return (
    <DemoLayout>
      {errorCode ? (
        <section className="card animate-rise mx-auto max-w-lg space-y-4 text-center">
          <Lock className="mx-auto size-10 text-warm" />
          <h1>
            {errorCode === "credentials"
              ? w("Log in to view this post", "මෙම පළකිරීම බැලීමට පිවිසෙන්න")
              : errorCode === "denied"
                ? w("Restricted batch discussion", "සීමිත කණ්ඩායම් සාකච්ඡාව")
                : w("Post unavailable", "පළකිරීම ලබාගත නොහැක")}
          </h1>
          <p>
            {errorCode === "credentials"
              ? w(
                  "This academy link is restricted. Sign in with your verified account ID to check access.",
                  "මෙම සබැඳිය සීමිතය. ප්‍රවේශය පරීක්ෂා කිරීමට ඔබේ ගිණුම් අංකයෙන් පිවිසෙන්න.",
                )
              : errorCode === "denied"
                ? w(
                    "Your account is not approved for this paper batch discussion.",
                    "මෙම කණ්ඩායම් සාකච්ඡාව සඳහා ඔබේ ගිණුමට අනුමැතිය නොමැත.",
                  )
                : w(
                    "This post is hidden, removed, or does not exist.",
                    "මෙම පළකිරීම සඟවා ඇත, ඉවත් කර ඇත, හෝ නොපවතී.",
                  )}
          </p>
          <a href="/login" className="btn">
            {w("Log in", "පිවිසෙන්න")}
          </a>
        </section>
      ) : !result ? (
        <p role="status">{w("Loading…", "පූරණය වෙමින්…")}</p>
      ) : (
        <article className="card animate-rise mx-auto max-w-3xl space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-primary/15 px-2.5 py-0.5 font-semibold text-primary">
              {result.post.audience === "public"
                ? w("Public challenge", "පොදු අභියෝගය")
                : result.post.batch_title || w("Academy discussion", "ඇකඩමි සාකච්ඡාව")}
            </span>
            {result.post.topic && (
              <span className="rounded-full bg-warm/15 px-2.5 py-0.5 font-semibold text-warm">
                {result.post.topic}
              </span>
            )}
          </div>
          <div className="flex items-start gap-3">
            {result.post.kind === "curated" && (
              <AcademyAvatar size="md" alt="Integral Academy" className="mt-1" />
            )}
            <div className="min-w-0 flex-1">
              <h1 className="!my-0">{result.post.title}</h1>
            </div>
          </div>
          <div className="whitespace-pre-wrap text-base leading-relaxed text-foreground">
            <RichTex text={result.post.body} />
          </div>
          {result.post.has_media && result.post.media_mime.startsWith("image/") && (
            <div className="overflow-hidden rounded-2xl border border-border bg-secondary/30">
              <img
                src={`/api/post-media/${result.post.id}/media`}
                alt={result.post.title}
                className="max-h-96 w-full object-contain"
              />
            </div>
          )}
          {result.post.hint && (
            <div>
              <button
                type="button"
                className="secondaryButton text-sm"
                onClick={() => setShowHint((v) => !v)}
              >
                <Lightbulb className="size-4 text-warm" />
                {showHint ? w("Hide hint", "ඉඟිය සඟවන්න") : w("Show hint", "ඉඟිය පෙන්වන්න")}
              </button>
              {showHint && (
                <div className="notice mt-3 whitespace-pre-wrap text-sm">
                  <RichTex text={result.post.hint} />
                </div>
              )}
            </div>
          )}
          {result.post.solution && (
            <div>
              <button
                type="button"
                className="secondaryButton text-sm"
                onClick={() => setShowSolution((v) => !v)}
              >
                <CheckCircle2 className="size-4 text-success" />
                {showSolution
                  ? w("Hide official solution", "නිල විසඳුම සඟවන්න")
                  : w("Reveal solution", "නිල විසඳුම පෙන්වන්න")}
              </button>
              {showSolution && (
                <div className="notice mt-3 whitespace-pre-wrap border border-success/40 text-sm">
                  <RichTex text={result.post.solution} />
                </div>
              )}
            </div>
          )}

          {result.public_only ? (
            <div className="notice space-y-2">
              <p className="text-sm font-semibold text-foreground">
                {w(
                  "Private student replies stay inside the verified academy.",
                  "සිසුන්ගේ පෞද්ගලික පිළිතුරු තහවුරු කළ ඇකඩමිය තුළ පමණක් ආරක්ෂිතව පවතී.",
                )}
              </p>
              <a href="/login" className="btn text-sm">
                {w("Log in to post a worked reply", "විසඳුමක් පළ කිරීමට පිවිසෙන්න")}
              </a>
            </div>
          ) : (
            <div className="space-y-3 border-t border-border pt-4">
              <h3>{w("Academy replies", "ඇකඩමි පිළිතුරු")} ({result.post.replies.length})</h3>
              {result.post.replies.map((r) => (
                <div key={r.id} className="rounded-2xl border border-border bg-secondary/35 p-3">
                  <p className="text-xs font-semibold text-foreground">
                    {r.author_name} {r.endorsed ? `· ${w("Teacher endorsed", "ගුරුවරයා අනුමත කළ")}` : ""}
                  </p>
                  <div className="mt-1 whitespace-pre-wrap text-sm">
                    <RichTex text={r.body} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>
      )}
    </DemoLayout>
  );
}
