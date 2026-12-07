import { NextResponse } from "next/server";
import { getCoinDetail } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ mint: string }> }
) {
  const { mint } = await context.params;
  const detail = await getCoinDetail(mint);

  if (!detail) {
    return NextResponse.json({ error: "Coin not found" }, { status: 404 });
  }

  return NextResponse.json(detail);
}
