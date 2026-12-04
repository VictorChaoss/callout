import { NextResponse } from "next/server";
import { getCoinDetail, simulatePump } from "@/lib/db/repository";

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

export async function POST(
  req: Request,
  context: { params: Promise<{ mint: string }> }
) {
  const { mint } = await context.params;
  const body = await req.json().catch(() => ({}));
  const multiplier = Number(body?.multiplier ?? 1.35);

  const detail = await simulatePump(mint, multiplier);
  if (!detail) {
    return NextResponse.json({ error: "Coin not found" }, { status: 404 });
  }

  return NextResponse.json(detail);
}
