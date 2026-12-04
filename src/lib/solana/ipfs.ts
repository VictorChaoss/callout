export interface PumpIpfsMetadataInput {
  name: string;
  symbol: string;
  description: string;
  imageBase64OrUrl?: string;
  twitter?: string;
  telegram?: string;
  website?: string;
}

export interface PumpIpfsResult {
  metadataUri: string;
  imageUri?: string;
}

/**
 * Uploads token artwork & metadata JSON to Pump.fun's official IPFS gateway.
 * Returns the `metadataUri` required by Pump.fun's `create` / `create_v2` instruction.
 */
export async function uploadToPumpIpfs(
  input: PumpIpfsMetadataInput
): Promise<PumpIpfsResult> {
  const form = new FormData();
  form.append("name", input.name.trim());
  form.append("symbol", input.symbol.trim().toUpperCase());
  form.append("description", input.description.trim());
  form.append("showName", "true");
  if (input.twitter) form.append("twitter", input.twitter.trim());
  if (input.telegram) form.append("telegram", input.telegram.trim());
  if (input.website) form.append("website", input.website.trim());

  if (input.imageBase64OrUrl) {
    let blob: Blob | null = null;
    if (input.imageBase64OrUrl.startsWith("data:")) {
      const [header, b64] = input.imageBase64OrUrl.split(",");
      const mime = header.match(/data:(.*?);/)?.[1] || "image/png";
      const buf = Buffer.from(b64, "base64");
      blob = new Blob([buf], { type: mime });
    } else if (input.imageBase64OrUrl.startsWith("http")) {
      const imgRes = await fetch(input.imageBase64OrUrl);
      if (imgRes.ok) {
        const arrBuf = await imgRes.arrayBuffer();
        const mime = imgRes.headers.get("content-type") || "image/png";
        blob = new Blob([arrBuf], { type: mime });
      }
    }
    if (blob) {
      form.append("file", blob, `${input.symbol.toLowerCase()}.png`);
    }
  }

  const res = await fetch("https://pump.fun/api/ipfs", {
    method: "POST",
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Pump.fun IPFS upload failed (${res.status}): ${errText}`);
  }

  const json = (await res.json()) as {
    metadataUri?: string;
    metadata?: { image?: string };
  };

  if (!json.metadataUri) {
    throw new Error("Pump.fun IPFS response missing metadataUri");
  }

  return {
    metadataUri: json.metadataUri,
    imageUri: json.metadata?.image,
  };
}
