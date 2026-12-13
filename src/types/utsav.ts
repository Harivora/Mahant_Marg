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
  /** Position of the railway station platform along the track */
  stationX: number;
  stationY: number;
  /** Normalized position [0..1) along the closed campus railway loop */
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
  timeSlotEn: string;
  timeSlotGu: string;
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
  enableSound: boolean;
  enableVoice: boolean;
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
