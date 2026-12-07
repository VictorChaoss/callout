import React from "react";
import { getCoinDetail } from "@/lib/db/repository";
import { CoinDetailClient } from "./CoinDetailClient";

export const dynamic = "force-dynamic";

export default async function CoinDetailPage({
  params,
}: {
  params: Promise<{ mint: string }>;
}) {
  const { mint } = await params;
  const detail = await getCoinDetail(mint);

  return <CoinDetailClient mint={mint} initialData={detail} />;
}
