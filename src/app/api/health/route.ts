import { NextResponse } from "next/server";
import { getStorageInfo } from "@/lib/store";

export async function GET() {
  const storage = await getStorageInfo();
  return NextResponse.json({
    ok: true,
    service: "baps-rajkot-utsav-express",
    domain: process.env.NEXT_PUBLIC_SITE_DOMAIN || "bapsrajkot.org",
    storage,
    sarvamConfigured: Boolean(process.env.SARVAM_API_KEY),
    timestamp: new Date().toISOString(),
  });
}
