import { NextResponse } from "next/server";
import { getRoom, identifyPlayer } from "@/lib/roomStore";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await context.params;
    const room = await getRoom(roomId);
    if (!room) {
      return NextResponse.json(
        { error: "Game room not found." },
        { status: 404 }
      );
    }

    const token = request.headers.get("x-player-token");
    const playerId = await identifyPlayer(roomId, token);

    return NextResponse.json({ room, playerId });
  } catch (err) {
    console.error("Failed to get room:", err);
    return NextResponse.json(
      { error: "Failed to load game room." },
      { status: 500 }
    );
  }
}
