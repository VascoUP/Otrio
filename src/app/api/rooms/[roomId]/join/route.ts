import { NextResponse } from "next/server";
import { joinRoom } from "@/lib/roomStore";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
      token?: string;
    };

    const result = await joinRoom(roomId, body.name, body.token);
    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("Failed to join room:", err);
    return NextResponse.json(
      { error: "Failed to join game room." },
      { status: 500 }
    );
  }
}
