import { GameRoom } from "@/components/GameRoom";

export default async function GamePage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = await params;
  return <GameRoom roomId={roomId} />;
}
