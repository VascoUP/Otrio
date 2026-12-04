import { NextResponse } from "next/server";
import type { PlayerColor } from "@/lib/otrio";
import { createRoom } from "@/lib/roomStore";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
      color?: PlayerColor;
    };
    const result = await createRoom(body.name, body.color);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error("Failed to create room:", err);
    return NextResponse.json(
      { error: "Failed to create game room." },
      { status: 500 }
    );
  }
}
