import { NextResponse } from "next/server";
import { runRoundSettlement } from "@/lib/store";

export async function POST() {
  const result = runRoundSettlement();
  return NextResponse.json(result);
}
