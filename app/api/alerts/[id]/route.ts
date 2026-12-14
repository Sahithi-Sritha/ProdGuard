export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { transition, store } from "@/lib/store";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const a = store.alerts.find((x) => x.id === params.id);
  if (!a) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(a);
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => ({}));
  const a = transition(params.id, body);
  if (!a) return NextResponse.json({ error: "bad request" }, { status: 400 });
  return NextResponse.json(a);
}
