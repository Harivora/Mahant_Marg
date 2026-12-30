import { NextRequest, NextResponse } from "next/server";
import {
  getCurrentSession,
  SESSION_COOKIE_NAME,
  signSessionToken,
  trackerKey,
  verifyPin,
} from "@/lib/auth";
import type { UserRole } from "@/types/utsav";

export async function GET() {
  const session = await getCurrentSession();
  return NextResponse.json({
    authenticated: Boolean(session),
    session,
    // Only an admin can hand out the link that starts tracking without a passcode
    ...(session?.role === "admin" ? { trackerKey: trackerKey() } : {}),
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      role?: UserRole;
      pin?: string;
      name?: string;
    };
    const role: UserRole = body.role === "admin" ? "admin" : "volunteer";
    const pin = typeof body.pin === "string" ? body.pin : "";
    const name =
      typeof body.name === "string" && body.name.trim().length > 0
        ? body.name.trim().slice(0, 60)
        : role === "admin"
        ? "Mandir Admin"
        : "Seva Volunteer";

    if (!verifyPin(pin, role)) {
      return NextResponse.json(
        { ok: false, error: "Invalid passcode for selected role." },
        { status: 401 }
      );
    }

    const exp = Date.now() + 1000 * 60 * 60 * 24 * 7; // 7 days
    const token = signSessionToken({ role, name, exp });

    const res = NextResponse.json({
      ok: true,
      session: { role, name, exp },
    });

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.json({ ok: false, error: "Malformed request." }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
