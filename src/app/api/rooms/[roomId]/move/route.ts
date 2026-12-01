import { NextResponse } from "next/server";
import type { PieceSize } from "@/lib/otrio";
import { makeMove } from "@/lib/roomStore";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      token?: string;
      cellIndex?: number;
      size?: PieceSize;
    };

    if (!body.token || typeof body.cellIndex !== "number" || !body.size) {
      return NextResponse.json(
        { error: "Missing move parameters." },
        { status: 400 }
      );
    }

    const result = await makeMove(roomId, body.token, body.cellIndex, body.size);
    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("Failed to make move:", err);
    return NextResponse.json(
      { error: "Failed to process move." },
      { status: 500 }
    );
  }
}
