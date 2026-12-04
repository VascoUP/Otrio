import { NextResponse } from "next/server";
import { sendChatMessage } from "@/lib/roomStore";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      token?: string;
      text?: string;
    };

    if (!body.token || typeof body.text !== "string") {
      return NextResponse.json(
        { error: "Missing chat parameters." },
        { status: 400 }
      );
    }

    const result = await sendChatMessage(roomId, body.token, body.text);
    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("Failed to send chat message:", err);
    return NextResponse.json(
      { error: "Failed to send message." },
      { status: 500 }
    );
  }
}
