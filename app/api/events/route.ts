export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { eventFeed } from "@/lib/store";

export async function GET() {
  return NextResponse.json(eventFeed());
}
