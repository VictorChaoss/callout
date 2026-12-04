import { NextResponse } from "next/server";
import { getFlywheelData } from "@/lib/db/repository";

export async function GET() {
  const stats = await getFlywheelData();
  return NextResponse.json(stats);
}
