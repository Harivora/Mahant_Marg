import type { CampusVenue, UtsavDataset, UtsavDay, VenueSession } from "@/types/utsav";
import { toGujaratiDigits } from "@/lib/gujarati";
import { formatTimeSlot, MORNING_LABEL } from "@/lib/schedule";

/**
 * Exact BAPS Shri Swaminarayan Mandir, Rajkot Campus Venues
 * Mapped in 1800x1050 space aligned directly to the full Google Maps satellite
 * layout including Sahakar Nagar Main Rd, BAPS Chhatralay (Student Living Area),
 * Premvati, and all 4 real campus entry points.
 */
export const DEFAULT_VENUES: CampusVenue[] = [
  {
    id: "entry-gate",
    nameEn: "Gate No. 3 (Kalawad Rd)",
    nameGu: "ગેટ નં. ૩ (કાલાવડ રોડ)",
    shortEn: "Gate No. 3",
    shortGu: "ગેટ નં. ૩",
    descriptionEn:
      "The iron gate on Kalawad Road, between the Mandir steps and Akshar Brahm Sankul, by which Param Pujya Mahant Swami Maharaj enters.",
    descriptionGu:
      "મંદિરનાં પગથિયાં અને અક્ષર બ્રહ્મ સંકુલની વચ્ચે, કાલાવડ રોડ પરનો લોખંડનો દરવાજો, જ્યાંથી પરમ પૂજ્ય મહંત સ્વામી મહારાજ પધારશે.",
    x: 980,
    y: 893,
    stationX: 963,
    stationY: 839,
    trackFraction: 0,
    iconType: "gate",
    accentColor: "#f59e0b",
  },
  {
    id: "main-mandir",
    nameEn: "Main Mandir & Shikhars",
    nameGu: "મુખ્ય મંદિર અને શિખર",
    shortEn: "Main Mandir",
    shortGu: "મુખ્ય મંદિર",
    descriptionEn:
      "Iconic pink-sandstone Shikharbaddha Mandir facing Kalawad Road with its grand staircase, 5 soaring shikhars, central ribbed dome, and carved terrace railings.",
    descriptionGu:
      "કાલાવડ રોડ તરફ મુખ ધરાવતું ભવ્ય ગુલાબી પથ્થરનું શિખરબદ્ધ મુખ્ય મંદિર, વિશાળ પગથિયાં અને ૫ દિવ્ય શિખરો.",
    x: 1038,
    y: 575,
    stationX: 1166,
    stationY: 756,
    trackFraction: 0.124,
    iconType: "mandir",
    accentColor: "#f97316",
  },
  {
    id: "chhatralay-premvati",
    nameEn: "BAPS Chhatralay & Premvati",
    nameGu: "બી.એ.પી.એસ. છાત્રાલય અને પ્રેમવતી",
    shortEn: "Chhatralay & Premvati",
    shortGu: "છાત્રાલય અને પ્રેમવતી",
    descriptionEn:
      "East campus block across Sahakar Nagar Main Rd housing the BAPS Student Living Hostel (Chhatralay) and Premvati sanctified dining pavilion.",
    descriptionGu:
      "સહકાર નગર મેઈન રોડની પૂર્વ બાજુએ આવેલું બી.એ.પી.એસ. વિદ્યાર્થી છાત્રાલય અને પ્રેમવતી ભોજન પ્રસાદ ભવન.",
    x: 1625,
    y: 488,
    // The golf car never leaves the Mandir campus: it waits inside the Sabhagruh Gate
    stationX: 1163,
    stationY: 400,
    trackFraction: 0.355,
    iconType: "sabha",
    accentColor: "#22c55e",
  },
  {
    id: "pramukh-swami-sabhagruh",
    nameEn: "Pramukh Swami Sabhagruh (Upstairs)",
    nameGu: "પ્રમુખ સ્વામી સભાગૃહ (ઉપરનો માળ)",
    shortEn: "PSM Sabhagruh",
    shortGu: "પ્રમુખ સ્વામી સભાગૃહ",
    descriptionEn:
      "Grand upstairs auditorium where Param Pujya Mahant Swami Maharaj performs daily Morning Puja, delivers blessings, and graces evening parayans.",
    descriptionGu:
      "ઉપરના માળે આવેલું વિશાળ પ્રમુખ સ્વામી સભાગૃહ, જ્યાં પરમ પૂજ્ય મહંત સ્વામી મહારાજની નિત્ય પ્રાતઃ પૂજા અને મુખ્ય સભાઓ યોજાય છે.",
    x: 1000,
    y: 138,
    stationX: 1025,
    stationY: 363,
    trackFraction: 0.441,
    iconType: "pramukh-hall",
    accentColor: "#f472b6",
  },
  {
    id: "yogi-sabhagruh",
    nameEn: "Yogi Sabhagruh (Ground Floor)",
    nameGu: "યોગી સભાગૃહ (ભોંયતળિયું)",
    shortEn: "Yogi Sabhagruh",
    shortGu: "યોગી સભાગૃહ",
    descriptionEn:
      "Ground-floor assembly auditorium beneath Pramukh Swami Sabhagruh hosting youth conventions, kirtan aradhana, and satsang assemblies.",
    descriptionGu:
      "પ્રમુખ સ્વામી સભાગૃહની નીચે ભોંયતળિયે આવેલું યોગી સભાગૃહ — યુવા અધિવેશન અને સત્સંગ સભાનું કેન્દ્ર.",
    x: 788,
    y: 163,
    stationX: 800,
    stationY: 438,
    trackFraction: 0.574,
    iconType: "yogi-hall",
    accentColor: "#fbbf24",
  },
  {
    id: "sant-ashram",
    nameEn: "Sant Ashram (Mahant Swami Niwas)",
    nameGu: "સંત આશ્રમ (મહંત સ્વામી નિવાસ)",
    shortEn: "Sant Ashram",
    shortGu: "સંત આશ્રમ",
    descriptionEn:
      "Sacred courtyard residence where Param Pujya Mahant Swami Maharaj and senior sadhus stay during the Rajkot Vicharan.",
    descriptionGu:
      "રાજકોટ વિચરણ દરમિયાન પરમ પૂજ્ય મહંત સ્વામી મહારાજ અને પૂજ્ય સંતોનું નિવાસ સ્થાન — સંત આશ્રમ.",
    x: 450,
    y: 331,
    stationX: 600,
    stationY: 475,
    trackFraction: 0.691,
    iconType: "kutir",
    accentColor: "#34d399",
  },
  {
    id: "akshar-brahm-sankul",
    nameEn: "Akshar Brahm Sankul",
    nameGu: "અક્ષર બ્રહ્મ સંકુલ",
    shortEn: "Akshar Brahm Sankul",
    shortGu: "અક્ષર બ્રહ્મ સંકુલ",
    descriptionEn:
      "Three-story pink-sandstone courtyard complex beside the Kalawad Road entrance featuring covered verandas, carved jharokhas, and satsang facilities.",
    descriptionGu:
      "મુખ્ય પ્રવેશદ્વાર પાસે આવેલું ત્રણ માળનું ગુલાબી પથ્થરનું અક્ષર બ્રહ્મ સંકુલ ભવન, જ્યાં આતિથ્ય અને સત્સંગ સેવાઓ ચાલે છે.",
    x: 538,
    y: 725,
    stationX: 694,
    stationY: 663,
    trackFraction: 0.811,
    iconType: "prasad",
    accentColor: "#fb923c",
  },
  {
    id: "abhishek-mandapam",
    nameEn: "Abhishek Mandapam (Underground Mandir)",
    nameGu: "અભિષેક મંડપમ (મંદિર નીચે)",
    shortEn: "Abhishek Mandapam",
    shortGu: "અભિષેક મંડપમ",
    descriptionEn:
      "Sacred underground sanctum beneath the Main Mandir plinth where devotees offer Vedic water abhishek to Shri Nilkanth Varni Maharaj.",
    descriptionGu:
      "મુખ્ય મંદિરના પ્લિન્થની નીચે આવેલ પવિત્ર અભિષેક મંડપમ, જ્યાં ભક્તો શ્રી નીલકંઠ વર્ણી મહારાજનો અભિષેક કરે છે.",
    x: 950,
    y: 663,
    stationX: 856,
    stationY: 805,
    trackFraction: 0.936,
    iconType: "mandapam",
    accentColor: "#38bdf8",
  },
];

/** One line of the printed programme: date, tithi, and what is held in the morning and in the evening. */
interface ProgrammeDay {
  dateISO: string;
  tithiEn: string;
  tithiGu: string;
  morning?: "arrival" | "puja" | "departure";
  evening?: { en: string; gu: string; moreEn?: string; moreGu?: string };
}

/** The programme as printed by the Mandir ("સંભવિત કાર્યક્રમ", so it may still change). A day with nothing is a rest day. */
const PROGRAMME: ProgrammeDay[] = [
  { dateISO: "2026-12-31", tithiEn: "Vad Aatham", tithiGu: "વદ આઠમ", morning: "arrival" },
  { dateISO: "2027-01-01", tithiEn: "Vad Nom", tithiGu: "વદ નોમ" },
  { dateISO: "2027-01-02", tithiEn: "Vad Dasham", tithiGu: "વદ દશમ", morning: "puja", evening: { en: "Swagat Sabha · First Ravi Sabha of the year", gu: "સ્વાગત સભા · વર્ષની પ્રથમ રવિસભા" } },
  { dateISO: "2027-01-03", tithiEn: "Ekadashi", tithiGu: "એકાદશી" },
  { dateISO: "2027-01-04", tithiEn: "Vad Baras", tithiGu: "વદ બારશ" },
  { dateISO: "2027-01-05", tithiEn: "Vad Teras", tithiGu: "વદ તેરશ", morning: "puja", evening: { en: "Yuva Din", gu: "યુવા દિન" } },
  { dateISO: "2027-01-06", tithiEn: "Vad Chaudash", tithiGu: "વદ ચૌદશ", morning: "puja", evening: { en: "Bal Din", gu: "બાળ દિન" } },
  { dateISO: "2027-01-07", tithiEn: "Amas", tithiGu: "અમાસ", morning: "puja", evening: { en: "Gramya Din", gu: "ગ્રામ્ય દિન" } },
  { dateISO: "2027-01-08", tithiEn: "Sud Padvo", tithiGu: "સુદ પડવો", morning: "puja", evening: { en: "Karyakar Din", gu: "કાર્યકર દિન" } },
  { dateISO: "2027-01-09", tithiEn: "Sud Bij", tithiGu: "સુદ બીજ", morning: "puja", evening: { en: "Chhatralay Din", gu: "છાત્રાલય દિન" } },
  { dateISO: "2027-01-10", tithiEn: "Sud Trij", tithiGu: "સુદ ત્રીજ", morning: "puja", evening: { en: "Jaher Satsang Sabha", gu: "જાહેર સત્સંગ સભા" } },
  { dateISO: "2027-01-11", tithiEn: "Sud Trij", tithiGu: "સુદ ત્રીજ" },
  { dateISO: "2027-01-12", tithiEn: "Sud Choth", tithiGu: "સુદ ચોથ", morning: "puja" },
  { dateISO: "2027-01-13", tithiEn: "Sud Pancham", tithiGu: "સુદ પાંચમ", morning: "puja" },
  { dateISO: "2027-01-14", tithiEn: "Makar Sankranti", tithiGu: "મકરસંક્રાંતિ", morning: "puja", evening: { en: "Samarpan Din · Jholi Samaroh", gu: "સમર્પણ દિન · ઝોળી સમારોહ" } },
  {
    dateISO: "2027-01-15", tithiEn: "Sud Satam", tithiGu: "સુદ સાતમ", morning: "puja",
    evening: { en: "Satsang Din", gu: "સત્સંગ દિન", moreEn: "Vyasan Mukti, Samuh Vartman and Janoi Vidhi.", moreGu: "વ્યસનમુક્તિ, સમૂહ વર્તમાન, જનોઈ વિધિ." },
  },
  { dateISO: "2027-01-16", tithiEn: "Sud Aatham", tithiGu: "સુદ આઠમ", morning: "puja", evening: { en: "Vidaay Sabha · Last Ravi Sabha", gu: "વિદાય સભા · અંતિમ રવિસભા" } },
  { dateISO: "2027-01-17", tithiEn: "Sud Nom", tithiGu: "સુદ નોમ" },
  { dateISO: "2027-01-18", tithiEn: "Sud Dasham", tithiGu: "સુદ દશમ", morning: "departure" },
];

const MANDIR_PHOTO = { url: "/images/real/mandir-day.jpg", captionEn: "BAPS Mandir, Rajkot", captionGu: "બી.એ.પી.એસ. મંદિર, રાજકોટ" };
const SABHA_PHOTO = { url: "/images/real/sabhagruh-evening.jpg", captionEn: "Pramukh Swami Sabhagruh", captionGu: "પ્રમુખ સ્વામી સભાગૃહ" };

type SessionCore = Pick<
  VenueSession,
  "venueId" | "startTime" | "endTime" | "eventNameEn" | "eventNameGu" | "descriptionEn" | "descriptionGu" | "photos" | "timeTbd"
>;

/** Arrival and leaving are only known as "morning": the golf car moves at these hours, the visitor reads "Morning". */
const MORNING: Record<"arrival" | "puja" | "departure", SessionCore> = {
  arrival: {
    venueId: "main-mandir",
    startTime: "09:00",
    endTime: "11:00",
    timeTbd: true,
    eventNameEn: "Arrival · Swagat · Ashirwad",
    eventNameGu: "આગમન · સ્વાગત · આશીર્વાદ",
    descriptionEn: "Param Pujya Mahant Swami Maharaj arrives in Rajkot.",
    descriptionGu: "પરમ પૂજ્ય મહંત સ્વામી મહારાજનું રાજકોટમાં આગમન.",
    photos: [MANDIR_PHOTO],
  },
  puja: {
    venueId: "pramukh-swami-sabhagruh",
    startTime: "06:00",
    endTime: "08:00",
    eventNameEn: "Puja Darshan · Ashirwad",
    eventNameGu: "પૂજા દર્શન · આશીર્વાદ",
    descriptionEn: "Morning puja darshan. Katha by Pujya Adarshjivan Swami.",
    descriptionGu: "પ્રાતઃ પૂજા દર્શન. પ્રાતઃ કથા: પૂ. આદર્શજીવન સ્વામી.",
    photos: [SABHA_PHOTO],
  },
  departure: {
    venueId: "entry-gate",
    startTime: "09:00",
    endTime: "10:00",
    timeTbd: true,
    eventNameEn: "Vidaay from Rajkot",
    eventNameGu: "રાજકોટથી વિદાય",
    descriptionEn: "Param Pujya Mahant Swami Maharaj departs from Rajkot.",
    descriptionGu: "પરમ પૂજ્ય મહંત સ્વામી મહારાજની રાજકોટથી વિદાય.",
    photos: [MANDIR_PHOTO],
  },
};

const REST = { en: "Rest day", gu: "વિરામ દિન" };
const MONTH = { "12": { en: "Dec", gu: "ડિસેમ્બર" }, "01": { en: "Jan", gu: "જાન્યુઆરી" } } as const;

function buildAllDays(): UtsavDay[] {
  return PROGRAMME.map((line, i) => {
    const id = `day-${i + 1}`;
    const [year, month, date] = line.dateISO.split("-");
    const cores: SessionCore[] = [];
    if (line.morning) cores.push(MORNING[line.morning]);
    if (line.evening) {
      const { en, gu, moreEn, moreGu } = line.evening;
      cores.push({
        venueId: "pramukh-swami-sabhagruh",
        startTime: "17:00",
        endTime: "20:00",
        eventNameEn: en,
        eventNameGu: gu,
        descriptionEn: [moreEn, "Evening sabha. Parayan by Param Pujya Viveksagar Swami."].filter(Boolean).join(" "),
        descriptionGu: [moreGu, "સાયં સભા. સાયં પારાયણ: પ.પૂ. વિવેકસાગર સ્વામી."].filter(Boolean).join(" "),
        photos: [SABHA_PHOTO],
      });
    }
    const main = cores[cores.length - 1];
    const m = MONTH[month as keyof typeof MONTH];
    return {
      id,
      dayNumber: i + 1,
      dateISO: line.dateISO,
      dateLabelEn: `${Number(date)} ${m.en} ${year}`,
      dateLabelGu: `${toGujaratiDigits(Number(date))} ${m.gu} ${toGujaratiDigits(year)}`,
      titleEn: main?.eventNameEn ?? REST.en,
      titleGu: main?.eventNameGu ?? REST.gu,
      subtitleEn: line.tithiEn,
      subtitleGu: line.tithiGu,
      published: true,
      sessions: cores.map((core, k): VenueSession => {
        const label = core.timeTbd ? MORNING_LABEL : formatTimeSlot(core.startTime!, core.endTime!);
        return {
          ...core,
          id: `${id}-s${k + 1}`,
          order: k + 1,
          timeSlotEn: label.en,
          timeSlotGu: label.gu,
          darshanNotesEn: "",
          darshanNotesGu: "",
          quoteEn: "",
          quoteGu: "",
          // Live or done is decided by the clock, not by a stored flag
          status: "upcoming",
          mainLessonsEn: [],
          mainLessonsGu: [],
          mainSourcesEn: [],
          mainSourcesGu: [],
        };
      }),
    };
  });
}

/** Seeded words about the old arrival gate, and what they say now. Words an admin wrote are never touched. */
export const GATE_WORDS: Record<string, string> = {
  "Arrival at Main Entry Gate, Welcome Sabha & Main Mandir Darshan":
    "Arrival at Gate No. 3, Welcome Sabha & Main Mandir Darshan",
  "મુખ્ય પ્રવેશદ્વારે પધરામણી, સ્વાગત સભા અને મુખ્ય મંદિર દર્શન":
    "ગેટ નં. ૩ પર પધરામણી, સ્વાગત સભા અને મુખ્ય મંદિર દર્શન",
  "Ceremonial welcome at the Kalawad Road Main Entry Gate below Akshar Brahm Sankul with Vedic chanting and floral welcome arches.":
    "Ceremonial welcome at Gate No. 3 on Kalawad Road with Vedic chanting and flowers.",
  "અક્ષર બ્રહ્મ સંકુલની નીચે કાલાવડ રોડ મુખ્ય પ્રવેશદ્વારે વૈદિક મંત્રોચ્ચાર અને પુષ્પવર્ષા સાથે ભવ્ય સ્વાગત.":
    "કાલાવડ રોડ પર ગેટ નં. ૩ પર વૈદિક મંત્રોચ્ચાર અને પુષ્પવર્ષા સાથે ભવ્ય સ્વાગત.",
  "Mangal Prasthan from Kalawad Rd Gate":
    "Mangal Prasthan from Gate No. 3",
  "કાલાવડ રોડ પ્રવેશદ્વારથી મંગળ પ્રસ્થાન":
    "ગેટ નં. ૩ થી મંગળ પ્રસ્થાન",
  "Devotees bid a joyous farewell below Akshar Brahm Sankul as the journey completes full circle.":
    "Devotees bid a joyous farewell at Gate No. 3 as the journey completes full circle.",
  "અક્ષર બ્રહ્મ સંકુલ નીચે મુખ્ય પ્રવેશદ્વાર પર યાત્રાની મંગળ પૂર્ણાહુતિ.":
    "ગેટ નં. ૩ પર યાત્રાની મંગળ પૂર્ણાહુતિ.",
  "Full circle back to Kalawad Road Main Entry Gate.":
    "Full circle back to Gate No. 3.",
  "કાલાવડ રોડ મુખ્ય પ્રવેશદ્વાર પર સમાપન.":
    "ગેટ નં. ૩ પર સમાપન.",
  "Sant Ashram, Concluding Morning Puja @ PSM Sabhagruh & Kalawad Rd Gate":
    "Sant Ashram, Concluding Morning Puja @ PSM Sabhagruh & Gate No. 3",
  "સંત આશ્રમ, અંતિમ પ્રાતઃ પૂજા અને મુખ્ય પ્રવેશદ્વારથી મંગળ પ્રસ્થાન":
    "સંત આશ્રમ, અંતિમ પ્રાતઃ પૂજા અને ગેટ નં. ૩ થી મંગળ પ્રસ્થાન",
};

/** Bump when venues or the seed schedule change in a way old stored data cannot follow. */
export const LAYOUT_VERSION = 10;

/** Titles used before the golf-car redesign; replaced once on upgrade if an admin never changed them. */
export const LEGACY_SITE_TITLES = {
  en: "BAPS Rajkot • Utsav Express",
  gu: "બી.એ.પી.એસ. રાજકોટ • ઉત્સવ એક્સપ્રેસ",
};

export function createInitialDataset(): UtsavDataset {
  return {
    version: 4,
    layoutVersion: LAYOUT_VERSION,
    updatedAt: new Date().toISOString(),
    config: {
      siteTitleEn: "BAPS Rajkot • Vicharan",
      siteTitleGu: "બી.એ.પી.એસ. રાજકોટ • વિચરણ",
      subtitleEn: "Param Pujya Mahant Swami Maharaj Rajkot Vicharan (31 Dec – 18 Jan)",
      subtitleGu: "પરમ પૂજ્ય મહંત સ્વામી મહારાજ રાજકોટ વિચરણ (૩૧ ડિસે. – ૧૮ જાન્યુ.)",
      domain: "bapsrajkot.org",
      defaultTheme: "sandstone",
      defaultLanguage: "en",
      autoTourSeconds: 12,
      enableSound: true,
      enableVoice: true,
      restVenueId: "sant-ashram",
    },
    venues: DEFAULT_VENUES,
    days: buildAllDays(),
  };
}
