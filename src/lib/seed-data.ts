import type { CampusVenue, UtsavDataset, UtsavDay, VenueSession } from "@/types/utsav";
import { toGujaratiDigits } from "@/lib/gujarati";
import { sessionClockTimes } from "@/lib/schedule";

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

interface DayTemplate {
  dayNumber: number;
  dateISO: string;
  dateLabelEn: string;
  dateLabelGu: string;
  titleEn: string;
  titleGu: string;
  subtitleEn: string;
  subtitleGu: string;
  sessions: Omit<VenueSession, "id" | "order">[];
}

export { toGujaratiDigits };

const RAW_DAYS: DayTemplate[] = [
  {
    dayNumber: 1,
    dateISO: "2026-12-31",
    dateLabelEn: "31 Dec 2026",
    dateLabelGu: "૩૧ ડિસેમ્બર ૨૦૨૬",
    titleEn: "Grand Swagat & Vicharan Prarambh",
    titleGu: "ભવ્ય સ્વાગત અને વિચરણ પ્રારંભ",
    subtitleEn: "Arrival at Gate No. 3, Welcome Sabha & Main Mandir Darshan",
    subtitleGu: "ગેટ નં. ૩ પર પધરામણી, સ્વાગત સભા અને મુખ્ય મંદિર દર્શન",
    sessions: [
      {
        venueId: "entry-gate",
        timeSlotEn: "4:30 PM – 5:15 PM",
        timeSlotGu: "સાંજે ૪:૩૦ – ૫:૧૫",
        eventNameEn: "Param Pujya Mahant Swami Maharaj Swagat",
        eventNameGu: "પરમ પૂજ્ય મહંત સ્વામી મહારાજનું ભવ્ય સ્વાગત",
        descriptionEn:
          "Ceremonial welcome at Gate No. 3 on Kalawad Road with Vedic chanting and flowers.",
        descriptionGu:
          "કાલાવડ રોડ પર ગેટ નં. ૩ પર વૈદિક મંત્રોચ્ચાર અને પુષ્પવર્ષા સાથે ભવ્ય સ્વાગત.",
        darshanNotesEn:
          "Devotees lined along the entrance promenade for first padharamani darshan.",
        darshanNotesGu:
          "ભક્તોએ પ્રવેશ માર્ગ પર પ્રથમ પધરામણીના ભાવભીના દર્શન કર્યા.",
        quoteEn: "“Where the Guru steps with love, every stone becomes a pilgrimage.”",
        quoteGu: "“જ્યાં સદ્ગુરુ પ્રેમથી પધારે, ત્યાં સમગ્ર પરિસર તીર્થધામ બની જાય છે.”",
        photos: [
          {
            url: "/images/real/courtyard-haveli.jpg",
            captionEn: "Akshar Brahm Sankul & Entrance Courtyard",
            captionGu: "અક્ષર બ્રહ્મ સંકુલ અને પ્રવેશ પ્રાંગણ",
          },
        ],
        status: "completed",
        mainLessonsEn: [
          "Greet every devotee and visitor with genuine humility and warmth (Dasatva).",
          "See Bhagwan's divine presence in the Mandir and in every act of seva.",
        ],
        mainLessonsGu: [
          "દરેક મુલાકાતી અને ભક્તનું નમ્રતા અને દાસત્વ ભાવથી સ્વાગત કરવું.",
          "મંદિરની પ્રત્યેક સેવામાં ભગવાનની દિવ્ય હાજરીનો અનુભવ કરવો.",
        ],
        mainSourcesEn: [
          "Vachanamrut Gadhada I-71 (Glory of the Sant)",
          "Swamini Vato 5/188",
        ],
        mainSourcesGu: [
          "વચનામૃત ગઢડા પ્રથમ ૭૧ (સંતનો મહિમા)",
          "સ્વામીની વાતો ૫/૧૮૮",
        ],
        volunteerName: "Rajkot Media Seva Team",
      },
      {
        venueId: "pramukh-swami-sabhagruh",
        timeSlotEn: "6:15 PM – 8:00 PM",
        timeSlotGu: "સાંજે ૬:૧૫ – ૮:૦૦",
        eventNameEn: "Day 1 Inaugural Welcome Sabha",
        eventNameGu: "પ્રથમ દિવસની ઉદ્ઘાટન સ્વાગત સભા",
        descriptionEn:
          "Kirtan Bhakti, Rajkot Satsang welcome presentation, and inspiring inaugural blessings by Param Pujya Mahant Swami Maharaj upstairs in Pramukh Swami Sabhagruh.",
        descriptionGu:
          "ઉપરના પ્રમુખ સ્વામી સભાગૃહમાં કીર્તન ભક્તિ, સ્વાગત રજૂઆત અને પરમ પૂજ્ય મહંત સ્વામી મહારાજના પ્રેરણાદાયી આશીર્વાદ.",
        darshanNotesEn:
          "Full Sabhagruh assembly filled with festive lamps and unified prayers for global harmony.",
        darshanNotesGu:
          "દીપમાળા અને સમૂહ પ્રાર્થનાથી છલકાતું ભવ્ય પ્રમુખ સ્વામી સભાગૃહ.",
        quoteEn: "“Unity in Satsang (Samp) is the greatest offering at the feet of Pramukh Swami Maharaj.”",
        quoteGu: "“સંપ, સુહૃદભાવ અને એકતા એ જ પ્રમુખ સ્વામી મહારાજને સાચી અંજલિ છે.”",
        photos: [
          {
            url: "/images/real/sabhagruh-evening.jpg",
            captionEn: "Pramukh Swami & Yogi Sabhagruh Illuminated Complex",
            captionGu: "રોશનીથી સજ્જ પ્રમુખ સ્વામી અને યોગી સભાગૃહ",
          },
        ],
        status: "completed",
        mainLessonsEn: [
          "Samp (unity), Suhradbhav (harmony), and Ekta (oneness) begin within our own family.",
          "Speak gently and avoid fault-finding during the 18-day Rajkot Utsav.",
        ],
        mainLessonsGu: [
          "સંપ, સુહૃદભાવ અને એકતાની શરૂઆત આપણા પોતાના પરિવારથી જ થાય છે.",
          "૧૮ દિવસના રાજકોટ ઉત્સવ દરમિયાન મીઠી વાણી અને નિર્દોષબુદ્ધિ રાખવી.",
        ],
        mainSourcesEn: [
          "Brahmaswarup Pramukh Swami Maharaj Centenary Message",
          "Vachanamrut Loya 12",
        ],
        mainSourcesGu: [
          "બ્રહ્મસ્વરૂપ પ્રમુખ સ્વામી મહારાજ શતાબ્દી સંદેશ",
          "વચનામૃત લોયા ૧૨",
        ],
        volunteerName: "Sabha Karyakar Team",
      },
      {
        venueId: "main-mandir",
        timeSlotEn: "8:05 PM – 8:30 PM",
        timeSlotGu: "રાત્રે ૮:૦૫ – ૮:૩૦",
        eventNameEn: "Thakorji Darshan & Sandhya Aarti",
        eventNameGu: "ઠાકોરજી દર્શન અને સંધ્યા આરતી",
        descriptionEn:
          "Mahant Swami Maharaj performs darshan of Shri Akshar-Purushottam Maharaj and graces the illuminated Main Mandir.",
        descriptionGu:
          "મહંત સ્વામી મહારાજ શ્રી અક્ષર-પુરુષોત્તમ મહારાજના દર્શન અને રોશનીથી સજ્જ મુખ્ય મંદિરમાં આરતી કરે છે.",
        darshanNotesEn:
          "Pink and golden floodlighting illuminating the 5 shikhars facing Kalawad Road.",
        darshanNotesGu: "કાલાવડ રોડ તરફ ઝળહળતા મુખ્ય મંદિરના ભવ્ય દર્શન.",
        quoteEn: "“Daily darshan anchors the mind in peace amidst a busy world.”",
        quoteGu: "“નિત્ય દર્શન વ્યસ્ત જીવનમાં પણ મનને અખંડ શાંતિ આપે છે.”",
        photos: [
          {
            url: "/images/real/mandir-evening.jpg",
            captionEn: "BAPS Rajkot Main Mandir Illuminated for Evening Darshan",
            captionGu: "સંધ્યા દર્શન સમયે રોશનીથી ઝળહળતું રાજકોટ મુખ્ય મંદિર",
          },
          {
            url: "/images/real/mandir-day.jpg",
            captionEn: "Pink Sandstone Shikhars of BAPS Rajkot Mandir",
            captionGu: "રાજકોટ મંદિરના ભવ્ય ગુલાબી પથ્થરના શિખરો",
          },
        ],
        status: "completed",
        mainLessonsEn: [
          "Keep 15 minutes of serene daily prayer and arti at home as a family.",
        ],
        mainLessonsGu: [
          "પરિવાર સાથે ઘરમાં દરરોજ ૧૫ મિનિટ શાંતિથી સંધ્યા આરતી અને પ્રાર્થના કરવી.",
        ],
        mainSourcesEn: ["Shikshapatri Shlok 51–53 (Daily Puja & Mandir Darshan)"],
        mainSourcesGu: ["શિક્ષાપત્રી શ્લોક ૫૧–૫૩ (નિત્ય પૂજા અને મંદિર દર્શન)"],
        volunteerName: "Mandir Seva Desk",
      },
    ],
  },
  {
    dayNumber: 2,
    dateISO: "2027-01-01",
    dateLabelEn: "1 Jan 2027",
    dateLabelGu: "૧ જાન્યુઆરી ૨૦૨૭",
    titleEn: "Nutan Varsh Morning Puja & Chhatralay Smruti",
    titleGu: "નૂતન વર્ષ પ્રાતઃ પૂજા અને છાત્રાલય સ્મૃતિ",
    subtitleEn: "Sant Ashram, Morning Puja @ PSM Sabhagruh, Chhatralay & Premvati, Abhishek & Yogi Sabhagruh",
    subtitleGu: "સંત આશ્રમ, પ્રાતઃ પૂજા, છાત્રાલય-પ્રેમવતી, અભિષેક મંડપમ અને યોગી સભાગૃહ",
    sessions: [
      {
        venueId: "sant-ashram",
        timeSlotEn: "6:15 AM – 6:30 AM",
        timeSlotGu: "સવારે ૬:૧૫ – ૬:૩૦",
        eventNameEn: "Sant Ashram Pratah Padharamani",
        eventNameGu: "સંત આશ્રમથી પ્રાતઃ પધરામણી",
        descriptionEn:
          "Param Pujya Mahant Swami Maharaj departs Sant Ashram courtyard toward Pramukh Swami Sabhagruh for New Year Morning Puja.",
        descriptionGu:
          "પરમ પૂજ્ય મહંત સ્વામી મહારાજ સંત આશ્રમથી નૂતન વર્ષની પ્રાતઃ પૂજા માટે પ્રમુખ સ્વામી સભાગૃહ તરફ પધારે છે.",
        darshanNotesEn: "Serene early-morning darshan along the inner Sant Ashram courtyard.",
        darshanNotesGu: "સંત આશ્રમ પ્રાંગણમાં પ્રાતઃકાળના પાવન દર્શન.",
        quoteEn: "“Begin each morning by remembering God before checking the world.”",
        quoteGu: "“સવારની પ્રથમ ક્ષણ સંસારને નહીં, પણ પરમાત્માને અર્પણ કરો.”",
        photos: [
          {
            url: "/images/real/courtyard-haveli.jpg",
            captionEn: "Sant Ashram & Courtyard Path",
            captionGu: "સંત આશ્રમ અને મંદિર પ્રાંગણ",
          },
        ],
        status: "completed",
        mainLessonsEn: [
          "Never skip morning Puja and 5 minutes of quiet introspection (Antardrashti).",
        ],
        mainLessonsGu: [
          "નિત્ય પ્રાતઃ પૂજા અને દરરોજ ૫ મિનિટ અંતર્દૃષ્ટિ અવશ્ય કરવી.",
        ],
        mainSourcesEn: ["Vachanamrut Gadhada II-28", "Satsang Diksha Shlok 62–68"],
        mainSourcesGu: ["વચનામૃત ગઢડા મધ્ય ૨૮", "સત્સંગ દીક્ષા શ્લોક ૬૨–૬૮"],
        volunteerName: "Puja Seva Team",
      },
      {
        venueId: "pramukh-swami-sabhagruh",
        timeSlotEn: "6:30 AM – 8:00 AM",
        timeSlotGu: "સવારે ૬:૩૦ – ૮:૦૦",
        eventNameEn: "Morning Puja & Vachanamrut Darshan (Upstairs)",
        eventNameGu: "પ્રાતઃ પૂજા અને વચનામૃત દર્શન (પ્રમુખ સ્વામી સભાગૃહ)",
        descriptionEn:
          "Grand Morning Puja and New Year blessings by Param Pujya Mahant Swami Maharaj in the upstairs Pramukh Swami Sabhagruh.",
        descriptionGu:
          "ઉપરના પ્રમુખ સ્વામી સભાગૃહમાં પરમ પૂજ્ય મહંત સ્વામી મહારાજની પાવન પ્રાતઃ પૂજા અને નૂતન વર્ષના આશીર્વાદ.",
        darshanNotesEn: "Thousands gather in the upper assembly hall with live kirtans and Vachanamrut reading.",
        darshanNotesGu: "હજારો ભક્તોની ઉપસ્થિતિમાં કીર્તન અને વચનામૃત પઠન.",
        quoteEn: "“A disciplined morning fills the entire day with spiritual strength.”",
        quoteGu: "“શિસ્તબદ્ધ સવાર સમગ્ર દિવસને આધ્યાત્મિક બળ આપે છે.”",
        photos: [],
        status: "completed",
        mainLessonsEn: [
          "Anchor your daily routine in Nitya Puja and Vachanamrut study.",
        ],
        mainLessonsGu: [
          "દૈનિક જીવનમાં નિત્ય પૂજા અને વચનામૃત વાંચનને પ્રથમ સ્થાન આપવું.",
        ],
        mainSourcesEn: ["Satsang Diksha Shlok 62–72"],
        mainSourcesGu: ["સત્સંગ દીક્ષા શ્લોક ૬૨–૭૨"],
        volunteerName: "Puja Seva Team",
      },
      {
        venueId: "chhatralay-premvati",
        timeSlotEn: "11:00 AM – 12:15 PM",
        timeSlotGu: "સવારે ૧૧:૦૦ – ૧૨:૧૫",
        eventNameEn: "Chhatralay Student Blessings & Premvati Prasad",
        eventNameGu: "છાત્રાલય વિદ્યાર્થી આશીર્વાદ અને પ્રેમવતી પ્રસાદ",
        descriptionEn:
          "Special visit across Sahakar Nagar Main Rd to bless BAPS Chhatralay students and sanctify Premvati Mahaprasad.",
        descriptionGu:
          "સહકાર નગર મેઈન રોડ પાર કરીને બી.એ.પી.એસ. છાત્રાલયના વિદ્યાર્થીઓને આશીર્વાદ અને પ્રેમવતી પ્રસાદ પાવન કર્યો.",
        darshanNotesEn: "Students welcome Swamishri in the Chhatralay courtyard beside Premvati.",
        darshanNotesGu: "છાત્રાલય પ્રાંગણ અને પ્રેમવતી ખાતે વિદ્યાર્થીઓ દ્વારા ભવ્ય સ્વાગત.",
        quoteEn: "“Vidya with Vinay and Bhakti shapes true leaders for society.”",
        quoteGu: "“વિદ્યા સાથે વિનય અને ભક્તિ જોડાય ત્યારે શ્રેષ્ઠ નાગરિકનું નિર્માણ થાય છે.”",
        photos: [],
        status: "live",
        mainLessonsEn: [
          "Balance academic excellence with daily satsang, humility, and seva.",
        ],
        mainLessonsGu: [
          "અભ્યાસની શ્રેષ્ઠતા સાથે નિત્ય સત્સંગ, વિનય અને સેવાભાવ જાળવવો.",
        ],
        mainSourcesEn: ["Shikshapatri – Vidyarthi Niyams"],
        mainSourcesGu: ["શિક્ષાપત્રી – વિદ્યાર્થી નિયમો"],
      },
      {
        venueId: "abhishek-mandapam",
        timeSlotEn: "4:00 PM – 5:15 PM",
        timeSlotGu: "સાંજે ૪:૦૦ – ૫:૧૫",
        eventNameEn: "Nilkanth Varni Maha-Abhishek (Underground Mandir)",
        eventNameGu: "નીલકંઠ વર્ણી મહા-અભિષેક (મંદિર નીચે)",
        descriptionEn:
          "Sacred water abhishek beneath the Main Mandir plinth praying for peace, de-addiction, and family harmony across Saurashtra.",
        descriptionGu:
          "મુખ્ય મંદિરની નીચે આવેલા અભિષેક મંડપમમાં શાંતિ અને પારિવારિક સુમેળ માટે પવિત્ર જળાભિષેક.",
        darshanNotesEn: "Special Sankalp Kalash and Vedic shanti-path in the underground mandapam.",
        darshanNotesGu: "મંદિર નીચેના અભિષેક મંડપમમાં વૈદિક શાંતિપાઠ.",
        quoteEn: "“Abhishek washes away inner restlessness and fills the heart with courage.”",
        quoteGu: "“અભિષેક મનની અશાંતિ દૂર કરી હૃદયમાં નિર્ભયતા અને ભક્તિ ભરે છે.”",
        photos: [],
        status: "upcoming",
        mainLessonsEn: [],
        mainLessonsGu: [],
        mainSourcesEn: [],
        mainSourcesGu: [],
      },
    ],
  },
];

const DAILY_THEMES: Array<{
  titleEn: string;
  titleGu: string;
  subtitleEn: string;
  subtitleGu: string;
  stops: Array<{
    venueId: string;
    timeSlotEn: string;
    timeSlotGu: string;
    eventNameEn: string;
    eventNameGu: string;
    descEn: string;
    descGu: string;
  }>;
}> = [
  {
    titleEn: "Morning Puja & Ghar Sabha Parayan",
    titleGu: "પ્રાતઃ પૂજા અને ઘરસભા પારાયણ",
    subtitleEn: "Morning Puja @ PSM Sabhagruh & Evening Sabha @ Yogi Sabhagruh",
    subtitleGu: "પ્રમુખ સ્વામી સભાગૃહમાં પ્રાતઃ પૂજા અને યોગી સભાગૃહમાં સભા",
    stops: [
      {
        venueId: "pramukh-swami-sabhagruh",
        timeSlotEn: "6:30 AM – 8:00 AM",
        timeSlotGu: "સવારે ૬:૩૦ – ૮:૦૦",
        eventNameEn: "Morning Puja & Ashirvad (Upstairs)",
        eventNameGu: "પ્રાતઃ પૂજા અને આશીર્વાદ",
        descEn: "Daily morning puja darshan and spiritual discourse upstairs in Pramukh Swami Sabhagruh.",
        descGu: "પ્રમુખ સ્વામી સભાગૃહમાં નિત્ય પ્રાતઃ પૂજા દર્શન અને સત્સંગ વાણી.",
      },
      {
        venueId: "yogi-sabhagruh",
        timeSlotEn: "5:30 PM – 8:00 PM",
        timeSlotGu: "સાંજે ૫:૩૦ – ૮:૦૦",
        eventNameEn: "Ghar Sabha Mahima Sabha (Ground Hall)",
        eventNameGu: "ઘરસભા મહિમા સભા",
        descEn: "Skits and discourses celebrating daily 20-minute family Ghar Sabha.",
        descGu: "યોગી સભાગૃહમાં દૈનિક ઘરસભાના મહિમાની પ્રેરણાદાયી રજૂઆત.",
      },
    ],
  },
  {
    titleEn: "Chhatralay, Premvati & Mandir Darshan",
    titleGu: "છાત્રાલય, પ્રેમવતી અને મંદિર દર્શન દિન",
    subtitleEn: "Morning Puja, Chhatralay & Premvati Seva & Main Mandir Aarti",
    subtitleGu: "પ્રાતઃ પૂજા, છાત્રાલય-પ્રેમવતી સેવા અને મુખ્ય મંદિર આરતી",
    stops: [
      {
        venueId: "pramukh-swami-sabhagruh",
        timeSlotEn: "6:30 AM – 8:00 AM",
        timeSlotGu: "સવારે ૬:૩૦ – ૮:૦૦",
        eventNameEn: "Morning Puja Darshan",
        eventNameGu: "પ્રાતઃ પૂજા દર્શન",
        descEn: "Morning puja and kirtan bhakti upstairs in Pramukh Swami Sabhagruh.",
        descGu: "પ્રમુખ સ્વામી સભાગૃહમાં પ્રાતઃ પૂજા અને કીર્તન ભક્તિ.",
      },
      {
        venueId: "chhatralay-premvati",
        timeSlotEn: "11:30 AM – 1:30 PM",
        timeSlotGu: "બપોરે ૧૧:૩૦ – ૧:૩૦",
        eventNameEn: "Chhatralay Youth Meet & Premvati Prasad",
        eventNameGu: "છાત્રાલય યુવા મિલન અને પ્રેમવતી પ્રસાદ",
        descEn: "Students & visiting haribhakto share sanctified Mahaprasad across Sahakar Nagar Main Rd.",
        descGu: "સહકાર નગર મેઈન રોડ પાસે છાત્રાલય અને પ્રેમવતી ખાતે મહાપ્રસાદ સેવા.",
      },
      {
        venueId: "main-mandir",
        timeSlotEn: "6:30 PM – 7:45 PM",
        timeSlotGu: "સાંજે ૬:૩૦ – ૭:૪૫",
        eventNameEn: "Sandhya Aarti & Shangar Darshan",
        eventNameGu: "સંધ્યા આરતી અને શણગાર દર્શન",
        descEn: "Festive evening darshan of the central shrines at the Main Mandir.",
        descGu: "મુખ્ય મંદિરમાં પુષ્પ શણગાર દર્શન અને સંધ્યા આરતી.",
      },
    ],
  },
  {
    titleEn: "Bal-Balika Sanskar & Sant Ashram",
    titleGu: "બાળ-બાલિકા સંસ્કાર અને સંત આશ્રમ",
    subtitleEn: "Sant Ashram Padharamani, Morning Puja & Sankul Cultural Meet",
    subtitleGu: "સંત આશ્રમ પધરામણી, પ્રાતઃ પૂજા અને સંકુલ સંસ્કાર મહોત્સવ",
    stops: [
      {
        venueId: "sant-ashram",
        timeSlotEn: "6:15 AM – 6:30 AM",
        timeSlotGu: "સવારે ૬:૧૫ – ૬:૩૦",
        eventNameEn: "Sant Ashram Morning Padharamani",
        eventNameGu: "સંત આશ્રમ પ્રાતઃ પધરામણી",
        descEn: "Children recite shlokas as Mahant Swami Maharaj walks from Sant Ashram.",
        descGu: "બાળકો દ્વારા શ્લોકગાન સાથે સંત આશ્રમથી પધરામણી દર્શન.",
      },
      {
        venueId: "pramukh-swami-sabhagruh",
        timeSlotEn: "6:30 AM – 8:00 AM",
        timeSlotGu: "સવારે ૬:૩૦ – ૮:૦૦",
        eventNameEn: "Morning Puja & Bal Mandal Ashirvad",
        eventNameGu: "પ્રાતઃ પૂજા અને બાળ મંડળ આશીર્વાદ",
        descEn: "Morning puja and value stories for Balaks and Balikas.",
        descGu: "પ્રમુખ સ્વામી સભાગૃહમાં બાળકો માટે પ્રાતઃ પૂજા અને સંસ્કાર કથા.",
      },
      {
        venueId: "akshar-brahm-sankul",
        timeSlotEn: "4:30 PM – 6:30 PM",
        timeSlotGu: "સાંજે ૪:૩૦ – ૬:૩૦",
        eventNameEn: "Sankul Sanskar Exhibition & Youth Meet",
        eventNameGu: "અક્ષર બ્રહ્મ સંકુલ સંસ્કાર પ્રદર્શન",
        descEn: "Interactive value displays and children's cultural presentations at Akshar Brahm Sankul.",
        descGu: "અક્ષર બ્રહ્મ સંકુલ ખાતે બાળ સંસ્કાર પ્રદર્શન અને રજૂઆત.",
      },
    ],
  },
  {
    titleEn: "Satsang Diksha & Abhishek Day",
    titleGu: "સત્સંગ દીક્ષા અને અભિષેક દિન",
    subtitleEn: "Morning Puja, Underground Abhishek & Evening Parayan",
    subtitleGu: "પ્રાતઃ પૂજા, અભિષેક મંડપમ અને સાંજનું પારાયણ",
    stops: [
      {
        venueId: "pramukh-swami-sabhagruh",
        timeSlotEn: "6:30 AM – 8:00 AM",
        timeSlotGu: "સવારે ૬:૩૦ – ૮:૦૦",
        eventNameEn: "Morning Puja & Satsang Diksha",
        eventNameGu: "પ્રાતઃ પૂજા અને સત્સંગ દીક્ષા",
        descEn: "Morning puja darshan and verse reflections upstairs in Pramukh Swami Sabhagruh.",
        descGu: "પ્રમુખ સ્વામી સભાગૃહમાં પ્રાતઃ પૂજા અને સત્સંગ દીક્ષા શ્લોક.",
      },
      {
        venueId: "abhishek-mandapam",
        timeSlotEn: "8:30 AM – 10:00 AM",
        timeSlotGu: "સવારે ૮:૩૦ – ૧૦:૦૦",
        eventNameEn: "Morning Abhishek Prayers (Underground)",
        eventNameGu: "પ્રાતઃ અભિષેક પ્રાર્થના (મંદિર નીચે)",
        descEn: "Devotees offer water abhishek beneath the Main Mandir with prayers for inner purity.",
        descGu: "મુખ્ય મંદિર નીચેના અભિષેક મંડપમમાં પવિત્ર જળાભિષેક.",
      },
    ],
  },
];

function buildAllDays(): UtsavDay[] {
  const days: UtsavDay[] = [];

  for (const raw of RAW_DAYS) {
    days.push({
      id: `day-${raw.dayNumber}`,
      dayNumber: raw.dayNumber,
      dateISO: raw.dateISO,
      dateLabelEn: raw.dateLabelEn,
      dateLabelGu: raw.dateLabelGu,
      titleEn: raw.titleEn,
      titleGu: raw.titleGu,
      subtitleEn: raw.subtitleEn,
      subtitleGu: raw.subtitleGu,
      published: true,
      isFeaturedToday: raw.dayNumber === 1,
      sessions: raw.sessions.map((s, idx) => ({
        ...s,
        id: `day-${raw.dayNumber}-s${idx + 1}`,
        order: idx + 1,
      })),
    });
  }

  const start = new Date("2027-01-02T00:00:00Z");
  const guMonths = ["જાન્યુઆરી"];
  for (let i = 0; i < 17; i++) {
    const dayNum = i + 3;
    const dt = new Date(start.getTime() + i * 86400000);
    const dayOfMonth = dt.getUTCDate();
    const dateISO = dt.toISOString().slice(0, 10);
    const isFinalDay = dayNum === 19;

    if (isFinalDay) {
      days.push({
        id: `day-${dayNum}`,
        dayNumber: dayNum,
        dateISO,
        dateLabelEn: `${dayOfMonth} Jan 2027`,
        dateLabelGu: `${toGujaratiDigits(dayOfMonth)} ${guMonths[0]} ૨૦૨૭`,
        titleEn: "Vidai Ashirvad & Gratitude Finale",
        titleGu: "વિદાય આશીર્વાદ અને કૃતજ્ઞતા સમાપન",
        subtitleEn: "Sant Ashram, Concluding Morning Puja @ PSM Sabhagruh & Gate No. 3",
        subtitleGu: "સંત આશ્રમ, અંતિમ પ્રાતઃ પૂજા અને ગેટ નં. ૩ થી મંગળ પ્રસ્થાન",
        published: true,
        sessions: [
          {
            id: `day-${dayNum}-s1`,
            venueId: "sant-ashram",
            order: 1,
            timeSlotEn: "6:15 AM – 6:30 AM",
            timeSlotGu: "સવારે ૬:૧૫ – ૬:૩૦",
            eventNameEn: "Final Sant Ashram Padharamani",
            eventNameGu: "અંતિમ સંત આશ્રમ પધરામણી",
            descriptionEn:
              "Heartfelt morning blessings for all Rajkot volunteers and sadhus before concluding puja.",
            descriptionGu:
              "સમાપન પૂર્વે રાજકોટના સર્વ સ્વયંસેવકોને હૃદયપૂર્વકના આશીર્વાદ.",
            darshanNotesEn: "Special thanks to seva mandals across all departments.",
            darshanNotesGu: "તમામ વિભાગોના સેવક ભાઈઓ-બહેનો પ્રત્યે આભાર વંદના.",
            quoteEn: "“Carry the warmth of this mandir into every home and heart.”",
            quoteGu: "“આ મંદિરની દિવ્ય ઉષ્મા અને શાંતિ દરેક ઘર સુધી પહોંચે એ જ પ્રાર્થના.”",
            photos: [
              {
                url: "/images/real/mandir-evening.jpg",
                captionEn: "Rajkot Mandir Illuminated Finale",
                captionGu: "રાજકોટ મંદિર સમાપન દર્શન",
              },
            ],
            status: "upcoming",
            mainLessonsEn: [],
            mainLessonsGu: [],
            mainSourcesEn: [],
            mainSourcesGu: [],
          },
          {
            id: `day-${dayNum}-s2`,
            venueId: "pramukh-swami-sabhagruh",
            order: 2,
            timeSlotEn: "6:30 AM – 9:30 AM",
            timeSlotGu: "સવારે ૬:૩૦ – ૯:૩૦",
            eventNameEn: "Concluding Morning Puja & Vidai Sabha",
            eventNameGu: "સમાપન પ્રાતઃ પૂજા અને વિદાય સભા",
            descriptionEn:
              "Final collective blessings upstairs in Pramukh Swami Sabhagruh before onward vicharan.",
            descriptionGu:
              "આગળના વિચરણ પૂર્વે પ્રમુખ સ્વામી સભાગૃહમાં સમાપન આશીર્વાદ.",
            darshanNotesEn: "Smruti summary & collective prayer across the Sabhagruh.",
            darshanNotesGu: "૧૮ દિવસના સ્મૃતિ સારાંશ સાથે સમૂહ પ્રાર્થના.",
            quoteEn: "“Pragati happens when Satsang becomes our daily breath.”",
            quoteGu: "“સત્સંગ આપણા દૈનિક જીવનનો શ્વાસ બને ત્યારે જ સાચી પ્રગતિ થાય છે.”",
            photos: [],
            status: "upcoming",
            mainLessonsEn: [],
            mainLessonsGu: [],
            mainSourcesEn: [],
            mainSourcesGu: [],
          },
          {
            id: `day-${dayNum}-s3`,
            venueId: "entry-gate",
            order: 3,
            timeSlotEn: "10:15 AM – 11:00 AM",
            timeSlotGu: "સવારે ૧૦:૧૫ – ૧૧:૦૦",
            eventNameEn: "Mangal Prasthan from Gate No. 3",
            eventNameGu: "ગેટ નં. ૩ થી મંગળ પ્રસ્થાન",
            descriptionEn:
              "Devotees bid a joyous farewell at Gate No. 3 as the journey completes full circle.",
            descriptionGu:
              "ગેટ નં. ૩ પર યાત્રાની મંગળ પૂર્ણાહુતિ.",
            darshanNotesEn: "Full circle back to Gate No. 3.",
            darshanNotesGu: "ગેટ નં. ૩ પર સમાપન.",
            quoteEn: "“Jay Swaminarayan! Until the next divine padharamani.”",
            quoteGu: "“જય સ્વામિનારાયણ! આગામી પાવન પધરામણીની પ્રતીક્ષામાં.”",
            photos: [],
            status: "upcoming",
            mainLessonsEn: [],
            mainLessonsGu: [],
            mainSourcesEn: [],
            mainSourcesGu: [],
          },
        ],
      });
      continue;
    }

    const tmpl = DAILY_THEMES[i % DAILY_THEMES.length];
    days.push({
      id: `day-${dayNum}`,
      dayNumber: dayNum,
      dateISO,
      dateLabelEn: `${dayOfMonth} Jan 2027`,
      dateLabelGu: `${toGujaratiDigits(dayOfMonth)} ${guMonths[0]} ૨૦૨૭`,
      titleEn: tmpl.titleEn,
      titleGu: tmpl.titleGu,
      subtitleEn: tmpl.subtitleEn,
      subtitleGu: tmpl.subtitleGu,
      published: true,
      sessions: tmpl.stops.map((st, idx) => ({
        id: `day-${dayNum}-s${idx + 1}`,
        venueId: st.venueId,
        order: idx + 1,
        timeSlotEn: st.timeSlotEn,
        timeSlotGu: st.timeSlotGu,
        eventNameEn: st.eventNameEn,
        eventNameGu: st.eventNameGu,
        descriptionEn: st.descEn,
        descriptionGu: st.descGu,
        darshanNotesEn:
          "Tentative schedule — Admin & Volunteers can update exact timings, photos, and post-session lessons anytime.",
        darshanNotesGu:
          "સંભવિત સમયપત્રક — એડમિન અને સ્વયંસેવકો ગમે ત્યારે ચોક્કસ સમય, ફોટા અને બોધપાઠ અપડેટ કરી શકે છે.",
        quoteEn: "“In the joy of others lies our own.” — Pramukh Swami Maharaj",
        quoteGu: "“બીજાના સુખમાં આપણું સુખ.” — પ્રમુખ સ્વામી મહારાજ",
        photos: [],
        status: "upcoming",
        mainLessonsEn: [],
        mainLessonsGu: [],
        mainSourcesEn: [],
        mainSourcesGu: [],
      })),
    });
  }

  // Every session gets explicit clock times (the live schedule runs on these) and starts as upcoming:
  // whether a session is live or done is decided by the clock, not by a stored flag.
  return days.map((d) => ({
    ...d,
    sessions: d.sessions.map((sess) => {
      const t = sessionClockTimes(sess);
      return { ...sess, startTime: t.start, endTime: t.end, status: "upcoming" as const };
    }),
  }));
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
export const LAYOUT_VERSION = 8;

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
