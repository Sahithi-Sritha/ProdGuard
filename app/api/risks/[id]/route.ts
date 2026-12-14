export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { riskById } from "@/lib/store";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const risk = riskById(params.id);
  if (!risk) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(risk);
}
