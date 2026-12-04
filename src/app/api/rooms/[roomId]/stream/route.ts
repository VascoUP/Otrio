import type { PublicRoomState } from "@/lib/otrio";
import { getRoom, isRedisEnabled, subscribeRoom } from "@/lib/roomStore";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(
  request: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await context.params;
  const initialRoom = await getRoom(roomId);

  if (!initialRoom) {
    return new Response("Game room not found", { status: 404 });
  }

  const encoder = new TextEncoder();
  let lastVersion = initialRoom.version;

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;

      const sendEvent = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          closed = true;
        }
      };

      const pushState = (room: PublicRoomState) => {
        lastVersion = room.version;
        sendEvent("state", room);
      };

      // Send initial snapshot immediately
      pushState(initialRoom);

      // Subscribe to in-process updates for instant delivery
      const unsubscribe = subscribeRoom(roomId, (updated) => {
        if (updated.version > lastVersion) {
          pushState(updated);
        }
      });

      // Heartbeat every 15s to keep SSE alive through proxies
      const heartbeat = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(": ping\n\n"));
        } catch {
          closed = true;
        }
      }, 15_000);

      // Optional cross-instance Redis poll when Upstash Redis is configured
      const redisPoller = isRedisEnabled()
        ? setInterval(async () => {
            if (closed) return;
            try {
              const latest = await getRoom(roomId);
              if (latest && latest.version > lastVersion) {
                pushState(latest);
              }
            } catch {
              // Transient network error; retry on next tick
            }
          }, 1500)
        : null;

      const cleanup = () => {
        if (closed) return;
        closed = true;
        unsubscribe();
        clearInterval(heartbeat);
        if (redisPoller) clearInterval(redisPoller);
        if (vercelTimeout) clearTimeout(vercelTimeout);
        try {
          controller.close();
        } catch {
          // Already closed
        }
      };

      // On Vercel serverless, gracefully end the stream at 55s so EventSource reconnects cleanly
      const vercelTimeout = process.env.VERCEL
        ? setTimeout(cleanup, 55_000)
        : null;

      request.signal.addEventListener("abort", cleanup);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
