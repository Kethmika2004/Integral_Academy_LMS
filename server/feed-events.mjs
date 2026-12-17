// Real-Time Feed Event Bus & Authorized Server-Sent Events (SSE) Stream
// - Broadcasts newly published posts, updates, removals, replies, and polls within milliseconds.
// - Every SSE subscriber is strictly checked against post audience & paper_batch permissions
//   before any event is written to the stream (private batch posts NEVER leak).

import { EventEmitter } from "node:events";

const feedBus = new EventEmitter();
feedBus.setMaxListeners(500);

export function emitFeedEvent(event) {
  feedBus.emit("feed", {
    type: event.type || "new_post",
    post_id: Number(event.post_id || 0),
    audience: event.audience || "academy",
    paper_batch: event.paper_batch ? Number(event.paper_batch) : null,
    author_id: event.author_id ? String(event.author_id) : "",
    topic: event.topic || "",
    subject_category: event.subject_category || "",
    created: event.created || new Date().toISOString(),
  });
}

export function subscribeFeedEvents(handler) {
  feedBus.on("feed", handler);
  return () => {
    feedBus.off("feed", handler);
  };
}

/**
 * Creates an authenticated Server-Sent Events (SSE) response for real-time feed notifications.
 * Enforces audience and paper_batch authorization per event before delivering to the client.
 */
export function createFeedSseResponse(sql, req, user, canViewBatchFn) {
  const encoder = new TextEncoder();
  const isAdmin = ["owner", "admin"].includes(user.role);

  let cleanup = () => {};

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;

      const sendChunk = (chunk) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
          cleanup();
        }
      };

      // Initial connection acknowledgment
      sendChunk(
        `event: connected\ndata: ${JSON.stringify({ ok: true, server_time: new Date().toISOString() })}\n\n`,
      );

      const onEvent = async (ev) => {
        if (closed) return;
        try {
          if (!isAdmin) {
            if (ev.audience === "batch") {
              if (!ev.paper_batch) return;
              const allowed = await canViewBatchFn(sql, user.id, ev.paper_batch);
              if (!allowed) return;
            } else if (!["public", "academy"].includes(ev.audience)) {
              return;
            }
          }
          sendChunk(`event: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`);
        } catch {
          // Ignore transient check errors without killing SSE stream
        }
      };

      const unsubscribe = subscribeFeedEvents(onEvent);

      // Keepalive heartbeat every 25 seconds so proxies/browsers keep the SSE connection healthy
      const heartbeat = setInterval(() => {
        sendChunk(`: ping ${Date.now()}\n\n`);
      }, 25_000);
      if (typeof heartbeat.unref === "function") heartbeat.unref();

      cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // already closed
        }
      };

      if (req.signal) {
        if (req.signal.aborted) {
          cleanup();
        } else {
          req.signal.addEventListener("abort", cleanup, { once: true });
        }
      }
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "private, no-cache, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    },
  });
}
