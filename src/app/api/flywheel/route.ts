import { NextResponse } from "next/server";
import { getFlywheelStats } from "@/lib/store";

export async function GET() {
  return NextResponse.json(getFlywheelStats());
}
