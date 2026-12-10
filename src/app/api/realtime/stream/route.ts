import { getRoomSnapshot, subscribeRealtime } from "@/lib/realtimeServer";

export const dynamic = "force-dynamic";

export async function GET() {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const sendEvent = (eventName: string, data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          // Stream closed
        }
      };

      // Send immediate room snapshot on connect
      sendEvent("snapshot", getRoomSnapshot());

      const unsubscribe = subscribeRealtime(sendEvent);
      const keepAlive = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: ping ${Date.now()}\n\n`));
        } catch {
          clearInterval(keepAlive);
        }
      }, 15000);

      // Cleanup handler via cancel
      (controller as unknown as { _cleanup?: () => void })._cleanup = () => {
        clearInterval(keepAlive);
        unsubscribe();
      };
    },
    cancel(controller) {
      const c = controller as unknown as { _cleanup?: () => void } | undefined;
      c?._cleanup?.();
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
