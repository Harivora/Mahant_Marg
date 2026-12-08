import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { loadDataset, saveDataset } from "@/lib/store";
import type { SessionPhoto, SessionStatus } from "@/types/utsav";

export async function POST(request: NextRequest) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "Volunteer or Admin passcode login required." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as {
      dayId: string;
      sessionId: string;
      status?: SessionStatus;
      darshanNotesEn?: string;
      darshanNotesGu?: string;
      quoteEn?: string;
      quoteGu?: string;
      mainLessonsEn?: string[];
      mainLessonsGu?: string[];
      mainSourcesEn?: string[];
      mainSourcesGu?: string[];
      photos?: SessionPhoto[];
      volunteerName?: string;
    };

    if (!body.dayId || !body.sessionId) {
      return NextResponse.json({ ok: false, error: "Missing dayId or sessionId." }, { status: 400 });
    }

    const current = await loadDataset();
    let found = false;

    const nextDays = current.days.map((day) => {
      if (day.id !== body.dayId) return day;
      return {
        ...day,
        sessions: day.sessions.map((s) => {
          if (s.id !== body.sessionId) return s;
          found = true;
          return {
            ...s,
            status: body.status ?? s.status,
            darshanNotesEn: body.darshanNotesEn ?? s.darshanNotesEn,
            darshanNotesGu: body.darshanNotesGu ?? s.darshanNotesGu,
            quoteEn: body.quoteEn ?? s.quoteEn,
            quoteGu: body.quoteGu ?? s.quoteGu,
            mainLessonsEn: body.mainLessonsEn ?? s.mainLessonsEn,
            mainLessonsGu: body.mainLessonsGu ?? s.mainLessonsGu,
            mainSourcesEn: body.mainSourcesEn ?? s.mainSourcesEn,
            mainSourcesGu: body.mainSourcesGu ?? s.mainSourcesGu,
            photos: body.photos ?? s.photos,
            volunteerName: body.volunteerName || session.name,
            updatedAt: new Date().toISOString(),
          };
        }),
      };
    });

    if (!found) {
      return NextResponse.json({ ok: false, error: "Target session not found." }, { status: 404 });
    }

    const saved = await saveDataset({ ...current, days: nextDays });
    return NextResponse.json({ ok: true, ...saved });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Update failed." },
      { status: 500 }
    );
  }
}
