export type VenueIconType =
  | "gate"
  | "mandir"
  | "mandapam"
  | "sabha"
  | "pramukh-hall"
  | "yogi-hall"
  | "kutir"
  | "prasad";

export interface CampusVenue {
  id: string;
  nameEn: string;
  nameGu: string;
  shortEn: string;
  shortGu: string;
  descriptionEn: string;
  descriptionGu: string;
  /** Position of the landmark building on the 1600x900 SVG canvas */
  x: number;
  y: number;
  /** Position of the golf-car stop on the campus path */
  stationX: number;
  stationY: number;
  /** Normalized position [0..1) along the closed campus path loop */
  trackFraction: number;
  iconType: VenueIconType;
  accentColor: string;
}

export interface SessionPhoto {
  url: string;
  captionEn: string;
  captionGu: string;
}

export type SessionStatus = "upcoming" | "live" | "completed";

export interface VenueSession {
  id: string;
  venueId: string;
  order: number;
  /** Display labels, generated from startTime and endTime */
  timeSlotEn: string;
  timeSlotGu: string;
  /** 24h "HH:mm" in India time, on the day's dateISO. These drive the live schedule. */
  startTime?: string;
  endTime?: string;
  /** The exact time is not announced yet: the label says "Morning", and startTime only moves the car */
  timeTbd?: boolean;
  eventNameEn: string;
  eventNameGu: string;
  descriptionEn: string;
  descriptionGu: string;
  darshanNotesEn: string;
  darshanNotesGu: string;
  quoteEn: string;
  quoteGu: string;
  photos: SessionPhoto[];
  status: SessionStatus;
  /** Post-session takeaways & scripture/prasang sources entered by volunteers */
  mainLessonsEn: string[];
  mainLessonsGu: string[];
  mainSourcesEn: string[];
  mainSourcesGu: string[];
  volunteerName?: string;
  updatedAt?: string;
}

export interface UtsavDay {
  id: string;
  dayNumber: number;
  dateISO: string;
  dateLabelEn: string;
  dateLabelGu: string;
  titleEn: string;
  titleGu: string;
  subtitleEn: string;
  subtitleGu: string;
  published: boolean;
  isFeaturedToday?: boolean;
  sessions: VenueSession[];
}

export interface UtsavConfig {
  siteTitleEn: string;
  siteTitleGu: string;
  subtitleEn: string;
  subtitleGu: string;
  domain: string;
  defaultTheme: "evening" | "sandstone";
  defaultLanguage: "en" | "gu";
  autoTourSeconds: number;
  /** Whether sound and voice buttons are offered. Both always start switched off. */
  enableSound: boolean;
  enableVoice: boolean;
  /** Where Swamishri rests between long gaps and overnight. Defaults to "sant-ashram". */
  restVenueId?: string;
  /** "Running late": shifts every session of one day by some minutes */
  delay?: { dateISO: string; minutes: number };
  /** Live GPS calibration: the GPS reading taken standing at each stop */
  gpsAnchors?: Array<{ venueId: string; lat: number; lng: number }>;
  /** Who sees the golf car's exact live position. "venue" (default): only signed-in staff. */
  gpsPublic?: "exact" | "venue";
  /** Live video for the big screen in Pramukh Swami Sabhagruh: a YouTube link or a direct https video */
  liveVideoUrl?: string;
}

export interface UtsavDataset {
  version: number;
  updatedAt: string;
  config: UtsavConfig;
  venues: CampusVenue[];
  days: UtsavDay[];
  /** Which campus layout (venues and schedule) this data was built for. Missing on data saved before layout 2. */
  layoutVersion?: number;
}

export type UserRole = "admin" | "volunteer";

export interface FlattenedStop {
  globalIndex: number;
  dayIndex: number;
  sessionIndex: number;
  day: UtsavDay;
  session: VenueSession;
  venue: CampusVenue;
}
