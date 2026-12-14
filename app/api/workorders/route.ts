export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { store, toggleWorkOrder } from "@/lib/store";

export async function GET() {
  return NextResponse.json({ now: store.now, workorders: store.workorders });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (body.action === "toggle" && body.id) {
    const wo = toggleWorkOrder(body.id);
    if (!wo) return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  return NextResponse.json({ now: store.now, workorders: store.workorders });
}
