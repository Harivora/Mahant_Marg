import type { CampusVenue, FlattenedStop, UtsavDataset } from "@/types/utsav";

export function buildVenueMap(venues: CampusVenue[]): Map<string, CampusVenue> {
  return new Map(venues.map((v) => [v.id, v]));
}

export function flattenUtsavStops(
  dataset: UtsavDataset,
  options?: { includeUnpublished?: boolean }
): FlattenedStop[] {
  const venueMap = buildVenueMap(dataset.venues);
  const stops: FlattenedStop[] = [];
  const sortedDays = [...dataset.days]
    .filter((d) => options?.includeUnpublished || d.published)
    .sort((a, b) => a.dayNumber - b.dayNumber);

  sortedDays.forEach((day, dayIndex) => {
    const sortedSessions = [...day.sessions].sort((a, b) => a.order - b.order);
    sortedSessions.forEach((session, sessionIndex) => {
      const venue = venueMap.get(session.venueId) || dataset.venues[0];
      if (!venue) return;
      stops.push({
        globalIndex: stops.length,
        dayIndex,
        sessionIndex,
        day,
        session,
        venue,
      });
    });
  });

  return stops;
}
