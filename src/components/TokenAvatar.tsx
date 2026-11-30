"use client";

import React from "react";

const GRADIENTS = [
  "from-[#14f195]/25 to-[#9945ff]/25 text-[#14f195] border-[#14f195]/25",
  "from-[#9945ff]/25 to-[#38bdf8]/25 text-[#c084fc] border-[#9945ff]/25",
  "from-[#14f195]/20 to-[#0f131d] text-white border-white/10",
  "from-[#38bdf8]/20 to-[#9945ff]/20 text-[#7dd3fc] border-[#38bdf8]/20",
];

interface Props {
  ticker: string;
  imageUrl?: string;
  size?: "sm" | "md" | "lg";
}

export function TokenAvatar({ ticker, imageUrl, size = "md" }: Props) {
  const isCustomImage =
    imageUrl && !imageUrl.includes("api.dicebear.com") && imageUrl.startsWith("http");

  const sizeClass =
    size === "sm"
      ? "h-9 w-9 text-xs"
      : size === "lg"
        ? "h-14 w-14 text-lg"
        : "h-11 w-11 text-sm";

  if (isCustomImage) {
    return (
      <img
        src={imageUrl}
        alt={ticker}
        className={`${sizeClass} shrink-0 rounded-full border border-white/10 object-cover`}
      />
    );
  }

  const hash = ticker
    .split("")
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const style = GRADIENTS[hash % GRADIENTS.length];
  const initials = ticker.replace(/^\$/, "").slice(0, 2).toUpperCase();

  return (
    <div
      className={`${sizeClass} ${style} flex shrink-0 items-center justify-center rounded-full border bg-gradient-to-br font-extrabold tracking-tight`}
    >
      {initials}
    </div>
  );
}
