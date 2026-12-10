import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BellOff, BellRing, Lock, MessageCircle, Pin, Send } from "lucide-react";
import { protectAny } from "@/lib/access";
import { AcademyAvatar } from "@/components/ia/bits";
import { DemoLayout } from "@/components/ia/DemoLayout";
import { Submit, Wait, useData, useWords } from "@/components/ia/Forms";
import { RichTex } from "@/components/ia/Tex";
import { call, type GroupItem, type GroupMessagesData } from "@/lib/client";

export const Route = createFileRoute("/messages")({
  beforeLoad: protectAny(),
  component: MessagesPage,
});

function MessagesPage() {
  const w = useWords();
  const { account } = Route.useRouteContext();
  const isAdmin = account.role !== "student";
  const area = isAdmin ? "admin" : "student";
  const { data: groupList, error, refresh: refreshGroups } = useData<{ groups: GroupItem[] }>("groups-data");

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [noticeId, setNoticeId] = useState<number | null>(null);
  const [thread, setThread] = useState<GroupMessagesData | null>(null);
  const [threadError, setThreadError] = useState("");
  const [draft, setDraft] = useState("");
  const [pinNew, setPinNew] = useState(false);

  // Pick initial group & optional notice from URL query (?group=...&notice=...) or first eligible group
  useEffect(() => {
    if (selectedId !== null || !groupList) return;
    if (typeof window !== "undefined") {
      const qs = new URLSearchParams(window.location.search);
      const fromUrl = Number(qs.get("group"));
      const fromNotice = Number(qs.get("notice"));
      if (Number.isSafeInteger(fromNotice) && fromNotice > 0) {
        setNoticeId(fromNotice);
      }
      if (Number.isSafeInteger(fromUrl) && fromUrl > 0) {
        setSelectedId(fromUrl);
        return;
      }
    }
    if (groupList.groups.length > 0) {
      setSelectedId(groupList.groups[0]!.id);
    }
  }, [groupList, selectedId]);

  async function loadThread(groupId: number, silent = false) {
    try {
      const q = noticeId ? `group-messages?group_id=${groupId}&notice=${noticeId}` : `group-messages?group_id=${groupId}`;
      const res = await call<GroupMessagesData>(q);
      setThread(res);
      setThreadError("");
      if (!silent && noticeId) {
        void call("push-ack", { message_id: noticeId }).catch(() => {});
      }
      if (!silent) refreshGroups();
    } catch (e) {
      setThread(null);
      setThreadError(e instanceof Error ? e.message : "denied");
    }
  }

  useEffect(() => {
    if (selectedId === null) return;
    void loadThread(selectedId);
    const timer = setInterval(() => {
      void loadThread(selectedId, true);
    }, 4000);
    return () => clearInterval(timer);
  }, [selectedId]);

  return (
    <DemoLayout area={area}>
      <div className="eyebrow">{w("Batch group messaging", "කණ්ඩායම් පණිවිඩ")}</div>
      <h1>{w("Messages", "පණිවිඩ")}</h1>
      <p className="max-w-2xl">
        {w(
          "Messaging is strictly group based by approved paper batch. Removing a student from a batch immediately stops message history and live updates.",
          "පණිවිඩ අනුමත ප්‍රශ්න පත්‍ර කණ්ඩායම් මත පමණක් ක්‍රියාත්මක වේ. කණ්ඩායමෙන් ඉවත් කළ සැනින් නව පණිවිඩ හා ඉතිහාසය අවහිර වේ.",
        )}
      </p>

      {!groupList ? (
        <Wait error={error} retry={refreshGroups} />
      ) : (
        <div className="reviewGrid animate-rise mt-6">
          <aside className="card space-y-3">
            <h2 className="!my-0 flex items-center gap-2 text-xl">
              <MessageCircle className="size-5 text-primary" />
              {w("Your batch groups", "ඔබේ කණ්ඩායම්")}
            </h2>
            {!groupList.groups.length && (
              <p className="text-sm">
                {w(
                  "No batch groups are available for your account yet.",
                  "ඔබේ ගිණුම සඳහා තවම කණ්ඩායම් නොමැත.",
                )}
              </p>
            )}
            {groupList.groups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedId(g.id)}
                className={`queue ${selectedId === g.id ? "active" : ""}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2">
                    {g.mode === "announcement" && <AcademyAvatar size="xs" alt="Integral Academy" />}
                    <strong className="truncate">{g.name}</strong>
                  </span>
                  {g.unread_count > 0 && (
                    <span className="rounded-full bg-warm px-2 py-0.5 text-xs font-bold text-warm-foreground">
                      {g.unread_count}
                    </span>
                  )}
                </div>
                <small>
                  {g.batch_title} ·{" "}
                  {g.mode === "announcement"
                    ? w("Announcement only", "දැනුම්දීම් පමණයි")
                    : w("Discussion", "සාකච්ඡාව")}
                  {g.muted ? ` · ${w("Muted", "නිහඬයි")}` : ""}
                </small>
                {g.last_message && (
                  <small className="truncate">{g.last_message}</small>
                )}
              </button>
            ))}
          </aside>

          <section className="card space-y-4">
            {threadError ? (
              <div className="notice space-y-2 text-center">
                <Lock className="mx-auto size-8 text-warm" />
                <p className="font-semibold text-foreground">
                  {w(
                    "Access to this batch group is restricted or has been removed.",
                    "මෙම කණ්ඩායමට ප්‍රවේශය සීමා කර හෝ ඉවත් කර ඇත.",
                  )}
                </p>
              </div>
            ) : !thread ? (
              <p>{w("Select a batch group to read messages.", "පණිවිඩ කියවීමට කණ්ඩායමක් තෝරන්න.")}</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                  <div className="flex items-center gap-3">
                    {thread.group.mode === "announcement" && (
                      <AcademyAvatar size="md" alt="Integral Academy" />
                    )}
                    <div>
                      <p className="eyebrow">{thread.group.batch_title}</p>
                      <h2 className="!my-0">{thread.group.name}</h2>
                      <small>
                        {thread.group.mode === "announcement"
                          ? w("Announcement only · Staff posts notices", "දැනුම්දීම් පමණයි · ගුරුවරයා පණිවිඩ පළ කරයි")
                          : w("Discussion mode · Approved batch members can reply", "සාකච්ඡා මාදිලිය · කණ්ඩායම් සිසුන්ට පිළිතුරු දිය හැක")}
                      </small>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="secondaryButton text-xs"
                    onClick={async () => {
                      await call("group-mute", {
                        group_id: thread.group.id,
                        muted: !thread.group.muted,
                      });
                      void loadThread(thread.group.id);
                    }}
                  >
                    {thread.group.muted ? (
                      <>
                        <BellRing className="size-4 text-primary" />
                        {w("Unmute notifications", "දැනුම්දීම් සක්‍රිය කරන්න")}
                      </>
                    ) : (
                      <>
                        <BellOff className="size-4 text-muted-foreground" />
                        {w("Mute group", "කණ්ඩායම නිහඬ කරන්න")}
                      </>
                    )}
                  </button>
                </div>

                {thread.pinned.length > 0 && (
                  <div className="space-y-2 rounded-2xl border border-warm/40 bg-warm/10 p-3.5">
                    <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-warm">
                      <Pin className="size-3.5" />
                      {w("Pinned notices", "වැදගත් දැනුම්දීම්")}
                    </p>
                    {thread.pinned.map((p) => (
                      <div
                        key={p.id}
                        className={`flex items-start gap-2.5 rounded-xl p-2 text-sm text-foreground ${
                          thread.highlighted_notice_id === p.id
                            ? "border border-primary bg-primary/10"
                            : ""
                        }`}
                      >
                        <AcademyAvatar size="xs" alt="Integral Academy" className="mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <strong>{p.author_name}: </strong>
                          <RichTex text={p.body} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
                  {!thread.messages.length ? (
                    <p className="text-sm">
                      {w("No messages in this group yet.", "මෙම කණ්ඩායමේ තවම පණිවිඩ නැත.")}
                    </p>
                  ) : (
                    thread.messages.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-2xl border p-3 text-sm ${
                          thread.highlighted_notice_id === m.id
                            ? "border-primary bg-primary/15 ring-1 ring-primary"
                            : m.is_mine
                              ? "border-primary/40 bg-primary/10"
                              : "border-border bg-secondary/35"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <strong className="text-foreground">
                            {m.author_name}
                            {m.author_role !== "student" ? ` · ${w("Staff", "ගුරු")}` : ""}
                            {m.pinned ? ` · ${w("Pinned", "වැදගත්")}` : ""}
                          </strong>
                          <span className="text-muted-foreground">
                            {new Date(m.created).toLocaleString("en-GB", {
                              timeZone: "Asia/Colombo",
                              timeStyle: "short",
                              dateStyle: "short",
                            })}
                          </span>
                        </div>
                        <div className="mt-1 whitespace-pre-wrap text-foreground">
                          <RichTex text={m.body} />
                        </div>
                        {isAdmin && (
                          <button
                            type="button"
                            className="mt-1.5 text-xs font-semibold text-primary underline"
                            onClick={async () => {
                              await call("group-pin", { id: m.id, pinned: !m.pinned });
                              void loadThread(thread.group.id);
                            }}
                          >
                            {m.pinned ? w("Unpin", "ඉවත් කරන්න") : w("Pin notice", "වැදගත් ලෙස පින් කරන්න")}
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>

                {thread.group.can_post ? (
                  <Submit
                    label={w("Send message", "පණිවිඩය යවන්න")}
                    run={async () => {
                      await call("group-send", {
                        group_id: thread.group.id,
                        body: draft,
                        pinned: isAdmin && pinNew,
                      });
                      setDraft("");
                      setPinNew(false);
                      void loadThread(thread.group.id);
                    }}
                  >
                    <label>
                      {w("Write a group message", "කණ්ඩායම් පණිවිඩයක් ලියන්න")}
                      <textarea
                        name="body"
                        required
                        rows={2}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                      />
                    </label>
                    {isAdmin && (
                      <label className="flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={pinNew}
                          onChange={(e) => setPinNew(e.target.checked)}
                        />
                        <span>{w("Pin as notice at top of group", "වැදගත් දැනුම්දීමක් ලෙස පින් කරන්න")}</span>
                      </label>
                    )}
                    <Send className="hidden" />
                  </Submit>
                ) : (
                  <p className="notice text-xs">
                    {w(
                      "This group is in announcement only mode. Only staff can send messages here.",
                      "මෙම කණ්ඩායම දැනුම්දීම් පමණක් මාදිලියේ පවතී. කාර්ය මණ්ඩලයට පමණක් පණිවිඩ යැවිය හැක.",
                    )}
                  </p>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </DemoLayout>
  );
}
