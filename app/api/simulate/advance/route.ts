export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { advance, store } from "@/lib/store";

export async function POST() {
  const before = store.now;
  const now = advance();
  return NextResponse.json({ before, now, advanced: now > before });
}
