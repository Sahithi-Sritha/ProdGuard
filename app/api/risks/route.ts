export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { risksNow } from "@/lib/store";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const kind = url.searchParams.get("kind");
  const lineId = url.searchParams.get("lineId");
  let risks = risksNow();
  if (kind) risks = risks.filter((r) => r.kind === kind);
  if (lineId) risks = risks.filter((r) => r.lineId === lineId);
  return NextResponse.json({ now: risks[0]?.history.at(-1)?.h ?? null, risks });
}
