import { NextResponse } from "next/server";
import { listAllCallouts, listCoins } from "@/lib/db/repository";
import { fetchNativePumpCallouts } from "@/lib/pump/callouts-client";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const syncLive = searchParams.get("sync") === "1";

  let syncedCount = 0;
  if (syncLive) {
    const { coins } = await listCoins();
    const trackedMints = new Set(coins.map((c) => c.mint));
    const liveCallouts = await fetchNativePumpCallouts(trackedMints);
    syncedCount = liveCallouts.length;
  }

  const callouts = await listAllCallouts();
  return NextResponse.json(
    { callouts, syncedCount },
    {
      headers: {
        "Cache-Control": "public, s-maxage=5, stale-while-revalidate=30",
      },
    }
  );
}
