import { NextResponse } from "next/server";
import { requestRematch } from "@/lib/roomStore";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      token?: string;
    };

    if (!body.token) {
      return NextResponse.json(
        { error: "Missing player token." },
        { status: 400 }
      );
    }

    const result = await requestRematch(roomId, body.token);
    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("Failed to request rematch:", err);
    return NextResponse.json(
      { error: "Failed to request rematch." },
      { status: 500 }
    );
  }
}
