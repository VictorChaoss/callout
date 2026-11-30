import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import { fetchNativePumpCallouts } from "@/lib/pump/callouts-client";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const syncLive = searchParams.get("sync") === "1";
  const store = getStore();

  let syncedCount = 0;
  if (syncLive) {
    const trackedMints = new Set(store.coins.map((c) => c.mint));
    const liveCallouts = await fetchNativePumpCallouts(trackedMints);
    syncedCount = liveCallouts.length;
  }

  const callouts = [...store.callouts].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return NextResponse.json({
    callouts,
    syncedCount,
  });
}
