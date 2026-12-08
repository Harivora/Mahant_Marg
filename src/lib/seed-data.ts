import type { CampusVenue, UtsavDataset, UtsavDay, VenueSession } from "@/types/utsav";

export const DEFAULT_VENUES: CampusVenue[] = [
  {
    id: "entry-gate",
    nameEn: "Main Entry Gate (Kalawad Rd)",
    nameGu: "મુખ્ય પ્રવેશદ્વાર (કાલાવડ રોડ)",
    shortEn: "Entry Gate",
    shortGu: "પ્રવેશદ્વાર",
    descriptionEn:
      "The grand carved pink-sandstone entrance welcoming Param Pujya Mahant Swami Maharaj and thousands of devotees from Kalawad Road.",
    descriptionGu:
      "કાલાવડ રોડથી પધારતા પરમ પૂજ્ય મહંત સ્વામી મહારાજ અને હજારો હરિભક્તોનું સ્વાગત કરતો ભવ્ય ગુલાબી પથ્થરનો મુખ્ય પ્રવેશદ્વાર.",
    x: 295,
    y: 865,
    stationX: 330,
    stationY: 755,
    trackFraction: 0,
    iconType: "gate",
    accentColor: "#f59e0b",
  },
  {
    id: "premvati-prasad",
    nameEn: "Premvati & Prasad Mandap",
    nameGu: "પ્રેમવતી અને પ્રસાદ મંડપ",
    shortEn: "Premvati",
    shortGu: "પ્રેમવતી",
    descriptionEn:
      "Sacred hospitality pavilion serving sanctified Mahaprasad and sattvik refreshments with seva spirit to visiting haribhakto.",
    descriptionGu:
      "પધારેલા હરિભક્તોને સેવાભાવથી પવિત્ર મહાપ્રસાદ અને સાત્વિક અલ્પાહાર પીરસતો આતિથ્ય મંડપ.",
    x: 165,
    y: 535,
    stationX: 280,
    stationY: 535,
    trackFraction: 0.125,
    iconType: "prasad",
    accentColor: "#fb923c",
  },
  {
    id: "yogi-sabhagruh",
    nameEn: "Yogi Sabhagruh",
    nameGu: "યોગી સભાગૃહ",
    shortEn: "Yogi Sabhagruh",
    shortGu: "યોગી સભાગૃહ",
    descriptionEn:
      "Dedicated assembly auditorium hosting youth conventions, kirtan aradhana, and regional satsang sessions.",
    descriptionGu:
      "યુવા અધિવેશન, કીર્તન આરાધના અને પ્રાદેશિક સત્સંગ સત્રોનું આયોજન કરતું ભવ્ય સભાગૃહ.",
    x: 365,
    y: 215,
    stationX: 440,
    stationY: 315,
    trackFraction: 0.25,
    iconType: "yogi-hall",
    accentColor: "#fbbf24",
  },
  {
    id: "main-mandir",
    nameEn: "Main Mandir & 9 Shikhars",
    nameGu: "મુખ્ય મંદિર અને ૯ શિખર",
    shortEn: "Main Mandir",
    shortGu: "મુખ્ય મંદિર",
    descriptionEn:
      "The sacred Bansipahadpur pink-sandstone and Makrana marble Shikharbaddha Mandir with 9 soaring shikhars enshrining Bhagwan Swaminarayan and Guru Parampara.",
    descriptionGu:
      "બંસીપહાડપુરના ગુલાબી પથ્થર અને મકરાણા આરસથી નિર્મિત ૯ શિખરબદ્ધ ભવ્ય મુખ્ય મંદિર.",
    x: 900,
    y: 190,
    stationX: 900,
    stationY: 345,
    trackFraction: 0.375,
    iconType: "mandir",
    accentColor: "#f97316",
  },
  {
    id: "abhishek-mandapam",
    nameEn: "Abhishek Mandapam",
    nameGu: "અભિષેક મંડપમ",
    shortEn: "Abhishek",
    shortGu: "અભિષેક મંડપમ",
    descriptionEn:
      "Carved stone mandapam where devotees offer holy water abhishek to Shri Nilkanth Varni Maharaj with Vedic prayers.",
    descriptionGu:
      "વૈદિક મંત્રોચ્ચાર સાથે ભક્તો શ્રી નીલકંઠ વર્ણી મહારાજનો પવિત્ર જળાભિષેક કરે છે તે કલાત્મક મંડપમ.",
    x: 1365,
    y: 230,
    stationX: 1295,
    stationY: 335,
    trackFraction: 0.5,
    iconType: "mandapam",
    accentColor: "#38bdf8",
  },
  {
    id: "sant-niwas",
    nameEn: "Sant Niwas / Kutir",
    nameGu: "સંત નિવાસ / કુટિર",
    shortEn: "Sant Kutir",
    shortGu: "સંત કુટિર",
    descriptionEn:
      "Serene residence courtyard where Param Pujya Mahant Swami Maharaj performs morning puja and blesses devotees and sadhus.",
    descriptionGu:
      "જ્યાં પરમ પૂજ્ય મહંત સ્વામી મહારાજ પ્રાતઃ પૂજા કરે છે અને સંતો-ભક્તોને આશીર્વાદ આપે છે તે શાંત નિવાસ સ્થાન.",
    x: 1620,
    y: 530,
    stationX: 1490,
    stationY: 535,
    trackFraction: 0.625,
    iconType: "kutir",
    accentColor: "#34d399",
  },
  {
    id: "pramukh-swami-sabhagruh",
    nameEn: "Pramukh Swami Sabhagruh",
    nameGu: "પ્રમુખ સ્વામી સભાગૃહ",
    shortEn: "PSM Sabhagruh",
    shortGu: "પ્રમુખ સ્વામી સભાગૃહ",
    descriptionEn:
      "Expansive convention hall hosting grand parayans, cultural presentations, and Mahant Swami Maharaj's evening ashirvad.",
    descriptionGu:
      "ભવ્ય પારાયણો, સાંસ્કૃતિક કાર્યક્રમો અને મહંત સ્વામી મહારાજના સાંજના આશીર્વાદ માટેનું વિશાળ સભાગૃહ.",
    x: 1430,
    y: 855,
    stationX: 1345,
    stationY: 740,
    trackFraction: 0.75,
    iconType: "pramukh-hall",
    accentColor: "#f472b6",
  },
  {
    id: "sabha-khand",
    nameEn: "Sabha Khand",
    nameGu: "સભા ખંડ",
    shortEn: "Sabha Khand",
    shortGu: "સભા ખંડ",
    descriptionEn:
      "Central satsang assembly hall inside the Mandir campus for daily morning katha, evening sabha, and samuh arti.",
    descriptionGu:
      "દૈનિક પ્રાતઃ કથા, સાંજની સભા અને સમૂહ આરતી માટે મંદિર પરિસરમાં આવેલો મુખ્ય સભા ખંડ.",
    x: 900,
    y: 855,
    stationX: 900,
    stationY: 725,
    trackFraction: 0.875,
    iconType: "sabha",
    accentColor: "#fbbf24",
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

const GUJARATI_DIGITS = ["૦", "૧", "૨", "૩", "૪", "૫", "૬", "૭", "૮", "૯"];
export function toGujaratiDigits(value: number | string): string {
  return String(value)
    .split("")
    .map((ch) => (ch >= "0" && ch <= "9" ? GUJARATI_DIGITS[Number(ch)] : ch))
    .join("");
}

const RAW_DAYS: DayTemplate[] = [
  {
    dayNumber: 1,
    dateISO: "2026-12-31",
    dateLabelEn: "31 Dec 2026",
    dateLabelGu: "૩૧ ડિસેમ્બર ૨૦૨૬",
    titleEn: "Grand Swagat & Vicharan Prarambh",
    titleGu: "ભવ્ય સ્વાગત અને વિચરણ પ્રારંભ",
    subtitleEn: "Arrival at Main Entry Gate, Thakorji Darshan & Welcome Sabha",
    subtitleGu: "મુખ્ય પ્રવેશદ્વારે પધરામણી, ઠાકોરજી દર્શન અને સ્વાગત સભા",
    sessions: [
      {
        venueId: "entry-gate",
        timeSlotEn: "4:30 PM – 5:15 PM",
        timeSlotGu: "સાંજે ૪:૩૦ – ૫:૧૫",
        eventNameEn: "Param Pujya Mahant Swami Maharaj Swagat",
        eventNameGu: "પરમ પૂજ્ય મહંત સ્વામી મહારાજનું ભવ્ય સ્વાગત",
        descriptionEn:
          "Ceremonial welcome at the Kalawad Road Main Entry Gate with Vedic chanting, nagar-kirtan, and floral welcome arches.",
        descriptionGu:
          "કાલાવડ રોડ મુખ્ય પ્રવેશદ્વારે વૈદિક મંત્રોચ્ચાર, કીર્તન અને પુષ્પવર્ષા સાથે ભવ્ય સ્વાગત.",
        darshanNotesEn:
          "Devotees lined along the decorated welcome promenade for first padharamani darshan.",
        darshanNotesGu:
          "ભક્તોએ શણગારેલા સ્વાગત માર્ગ પર પ્રથમ પધરામણીના ભાવભીના દર્શન કર્યા.",
        quoteEn: "“Where the Guru steps with love, every stone becomes a pilgrimage.”",
        quoteGu: "“જ્યાં સદ્ગુરુ પ્રેમથી પધારે, ત્યાં સમગ્ર પરિસર તીર્થધામ બની જાય છે.”",
        photos: [
          {
            url: "/images/real/courtyard-haveli.jpg",
            captionEn: "BAPS Rajkot Mandir Courtyard & Entrance",
            captionGu: "બી.એ.પી.એસ. રાજકોટ મંદિર પ્રાંગણ",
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
        venueId: "main-mandir",
        timeSlotEn: "5:20 PM – 6:00 PM",
        timeSlotGu: "સાંજે ૫:૨૦ – ૬:૦૦",
        eventNameEn: "Thakorji Darshan & Sandhya Aarti",
        eventNameGu: "ઠાકોરજી દર્શન અને સંધ્યા આરતી",
        descriptionEn:
          "Mahant Swami Maharaj performs darshan of Shri Akshar-Purushottam Maharaj and leads the auspicious Sandhya Aarti.",
        descriptionGu:
          "મહંત સ્વામી મહારાજ શ્રી અક્ષર-પુરુષોત્તમ મહારાજના દર્શન અને મંગળ સંધ્યા આરતી કરે છે.",
        darshanNotesEn:
          "Quiet contemplation inside the central marble mandap during evening aarti bells.",
        darshanNotesGu: "સંધ્યા આરતીના નાદ સાથે મુખ્ય મંડપમાં શાંત ભક્તિમય દર્શન.",
        quoteEn: "“Daily darshan anchors the mind in peace amidst a busy world.”",
        quoteGu: "“નિત્ય દર્શન વ્યસ્ત જીવનમાં પણ મનને અખંડ શાંતિ આપે છે.”",
        photos: [
          {
            url: "/images/real/mandir-evening.jpg",
            captionEn: "BAPS Rajkot Main Mandir Illuminated for Sandhya Aarti",
            captionGu: "સંધ્યા આરતી સમયે રોશનીથી ઝળહળતું રાજકોટ મુખ્ય મંદિર",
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
      {
        venueId: "sabha-khand",
        timeSlotEn: "6:15 PM – 8:00 PM",
        timeSlotGu: "સાંજે ૬:૧૫ – ૮:૦૦",
        eventNameEn: "Day 1 Inaugural Welcome Sabha",
        eventNameGu: "પ્રથમ દિવસની ઉદ્ઘાટન સ્વાગત સભા",
        descriptionEn:
          "Kirtan Bhakti, Rajkot Satsang welcome presentation, and inspiring inaugural blessings by Param Pujya Mahant Swami Maharaj.",
        descriptionGu:
          "કીર્તન ભક્તિ, રાજકોટ સત્સંગ સ્વાગત રજૂઆત અને પરમ પૂજ્ય મહંત સ્વામી મહારાજના પ્રેરણાદાયી આશીર્વાદ.",
        darshanNotesEn:
          "Full Sabha Khand assembly filled with festive lamps and unified prayers for global harmony.",
        darshanNotesGu:
          "દીપમાળા અને સમૂહ પ્રાર્થનાથી છલકાતો ભવ્ય સભા ખંડ.",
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
    ],
  },
  {
    dayNumber: 2,
    dateISO: "2027-01-01",
    dateLabelEn: "1 Jan 2027",
    dateLabelGu: "૧ જાન્યુઆરી ૨૦૨૭",
    titleEn: "Nutan Varsh Sankalp & Morning Puja",
    titleGu: "નૂતન વર્ષ સંકલ્પ અને પ્રાતઃ પૂજા",
    subtitleEn: "Morning Puja Darshan, Abhishek & Youth Convention",
    subtitleGu: "પ્રાતઃ પૂજા દર્શન, અભિષેક અને યુવા અધિવેશન",
    sessions: [
      {
        venueId: "sant-niwas",
        timeSlotEn: "6:30 AM – 7:45 AM",
        timeSlotGu: "સવારે ૬:૩૦ – ૭:૪૫",
        eventNameEn: "Pratah Puja & Nitya Niyam Darshan",
        eventNameGu: "પ્રાતઃ પૂજા અને નિત્ય નિયમ દર્શન",
        descriptionEn:
          "Start the first morning of 2027 in the serene presence of Mahant Swami Maharaj performing morning puja and reading Vachanamrut.",
        descriptionGu:
          "૨૦૨૭ની પ્રથમ સવારનો શુભારંભ મહંત સ્વામી મહારાજની પાવન પ્રાતઃ પૂજા અને વચનામૃત વાંચનના દર્શન સાથે.",
        darshanNotesEn: "Peaceful morning courtyard atmosphere with soft dhoon chanting.",
        darshanNotesGu: "મધુર ધૂનના નાદ સાથે શાંત પ્રાતઃ પૂજા દર્શન.",
        quoteEn: "“Begin each morning by remembering God before checking the world.”",
        quoteGu: "“સવારની પ્રથમ ક્ષણ સંસારને નહીં, પણ પરમાત્માને અર્પણ કરો.”",
        photos: [
          {
            url: "/images/real/courtyard-haveli.jpg",
            captionEn: "Sant Niwas & Courtyard Veranda at Rajkot Mandir",
            captionGu: "રાજકોટ મંદિર ખાતે સંત નિવાસ પ્રાંગણ",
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
        venueId: "abhishek-mandapam",
        timeSlotEn: "9:30 AM – 11:00 AM",
        timeSlotGu: "સવારે ૯:૩૦ – ૧૧:૦૦",
        eventNameEn: "Nilkanth Varni Maha-Abhishek & Sankalp",
        eventNameGu: "નીલકંઠ વર્ણી મહા-અભિષેક અને સંકલ્પ",
        descriptionEn:
          "Sacred Abhishek prayers for peace, de-addiction, and family harmony across Saurashtra.",
        descriptionGu:
          "સૌરાષ્ટ્રમાં શાંતિ, વ્યસનમુક્તિ અને પારિવારિક સુમેળ માટે પવિત્ર નીલકંઠ વર્ણી અભિષેક.",
        darshanNotesEn: "Special Sankalp Kalash and Vedic shanti-path at the Mandapam.",
        darshanNotesGu: "અભિષેક મંડપમમાં વિશેષ સંકલ્પ કળશ અને વૈદિક શાંતિપાઠ.",
        quoteEn: "“Abhishek washes away inner restlessness and fills the heart with courage.”",
        quoteGu: "“અભિષેક મનની અશાંતિ દૂર કરી હૃદયમાં નિર્ભયતા અને ભક્તિ ભરે છે.”",
        photos: [],
        status: "live",
        mainLessonsEn: [
          "Take one positive personal niyam for 2027 (kindness, truthfulness, or seva).",
        ],
        mainLessonsGu: [
          "૨૦૨૭ માટે એક શુભ નિયમ (સત્ય, નમ્રતા કે નિયમિત સેવા) અપનાવવો.",
        ],
        mainSourcesEn: ["Nilkanth Charitra – Tapasya Prasang in Himalayas"],
        mainSourcesGu: ["નીલકંઠ ચરિત્ર – હિમાલય તપસ્યા પ્રસંગ"],
      },
      {
        venueId: "yogi-sabhagruh",
        timeSlotEn: "5:30 PM – 8:00 PM",
        timeSlotGu: "સાંજે ૫:૩૦ – ૮:૦૦",
        eventNameEn: "Yuva Sankalp & Kirtan Aradhana",
        eventNameGu: "યુવા સંકલ્પ અને કીર્તન આરાધના",
        descriptionEn:
          "Vibrant evening gathering for Rajkot youth featuring soulful kirtans, drama, and guidance on purposeful living.",
        descriptionGu:
          "રાજકોટના યુવાનો માટે ભાવવાહી કીર્તન, નાટિકા અને મૂલ્યનિષ્ઠ જીવન પર પ્રેરણાદાયી માર્ગદર્શન.",
        darshanNotesEn: "Live kirtan choir and glowing stage backdrop.",
        darshanNotesGu: "ભવ્ય સ્ટેજ અને યુવા કીર્તન મંડળ દ્વારા જીવંત રજૂઆત.",
        quoteEn: "“Character is the true wealth of youth.”",
        quoteGu: "“શુદ્ધ ચારિત્ર્ય એ જ યુવાધનની સાચી સંપત્તિ છે.”",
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
      titleEn: "Vachanamrut Katha & Ghar Sabha",
      titleGu: "વચનામૃત કથા અને ઘરસભા દિન",
      subtitleEn: "Morning Puja, Vachanamrut Parayan & Family Satsang",
      subtitleGu: "પ્રાતઃ પૂજા, વચનામૃત પારાયણ અને ઘરસભા મહોત્સવ",
      stops: [
        {
          venueId: "sant-niwas",
          timeSlotEn: "6:30 AM – 7:45 AM",
          timeSlotGu: "સવારે ૬:૩૦ – ૭:૪૫",
          eventNameEn: "Morning Puja & Ashirvad",
          eventNameGu: "પ્રાતઃ પૂજા અને આશીર્વાદ",
          descEn: "Daily morning puja darshan and spiritual discourse at Sant Niwas courtyard.",
          descGu: "સંત નિવાસ પ્રાંગણમાં નિત્ય પ્રાતઃ પૂજા દર્શન અને સત્સંગ વાણી.",
        },
        {
          venueId: "pramukh-swami-sabhagruh",
          timeSlotEn: "5:30 PM – 8:00 PM",
          timeSlotGu: "સાંજે ૫:૩૦ – ૮:૦૦",
          eventNameEn: "Ghar Sabha Mahima Sabha",
          eventNameGu: "ઘરસભા મહિમા સભા",
          descEn: "Skits and discourses celebrating daily 20-minute family Ghar Sabha.",
          descGu: "દૈનિક ૨૦ મિનિટની ઘરસભાના મહિમાને ઉજાગર કરતી પ્રેરણાદાયી સભા.",
        },
      ],
    },
    {
      titleEn: "Bhakti & Annakut Seva",
      titleGu: "ભક્તિ અને અન્નકૂટ સેવા દિન",
      subtitleEn: "Mandir Darshan, Premvati Seva & Evening Satsang",
      subtitleGu: "મંદિર દર્શન, પ્રેમવતી સેવા અને સાંજની સભા",
      stops: [
        {
          venueId: "main-mandir",
          timeSlotEn: "7:00 AM – 8:30 AM",
          timeSlotGu: "સવારે ૭:૦૦ – ૮:૩૦",
          eventNameEn: "Shangar Aarti & Thakorji Darshan",
          eventNameGu: "શણગાર આરતી અને ઠાકોરજી દર્શન",
          descEn: "Festive floral shangar darshan of the central shrines at the Main Mandir.",
          descGu: "મુખ્ય મંદિરના ગર્ભગૃહમાં પુષ્પ શણગાર દર્શન અને આરતી.",
        },
        {
          venueId: "premvati-prasad",
          timeSlotEn: "11:30 AM – 1:30 PM",
          timeSlotGu: "બપોરે ૧૧:૩૦ – ૧:૩૦",
          eventNameEn: "Mahaprasad & Annakshetra Seva",
          eventNameGu: "મહાપ્રસાદ અને અન્નક્ષેત્ર સેવા",
          descEn: "Devotees partake in sanctified prasad prepared with devotion and cleanliness.",
          descGu: "પવિત્રતા અને ભક્તિભાવથી તૈયાર કરેલ મહાપ્રસાદની સેવા.",
        },
        {
          venueId: "sabha-khand",
          timeSlotEn: "6:00 PM – 8:00 PM",
          timeSlotGu: "સાંજે ૬:૦૦ – ૮:૦૦",
          eventNameEn: "Bhakti Sangeet & Ashirvad",
          eventNameGu: "ભક્તિ સંગીત અને આશીર્વાદ",
          descEn: "Evening kirtan bhakti and spiritual insights on selfless service.",
          descGu: "સાંજની કીર્તન ભક્તિ અને નિઃસ્વાર્થ સેવા પર સદ્ગુરુ વાણી.",
        },
      ],
    },
    {
      titleEn: "Bal-Balika Sanskar Utsav",
      titleGu: "બાળ-બાલિકા સંસ્કાર ઉત્સવ",
      subtitleEn: "Morning Darshan, Children's Cultural Fest & Sabha",
      subtitleGu: "પ્રાતઃ દર્શન, બાળ સંસ્કાર મહોત્સવ અને સભા",
      stops: [
        {
          venueId: "sant-niwas",
          timeSlotEn: "6:30 AM – 7:45 AM",
          timeSlotGu: "સવારે ૬:૩૦ – ૭:૪૫",
          eventNameEn: "Pratah Puja & Bal Mandal Darshan",
          eventNameGu: "પ્રાતઃ પૂજા અને બાળ મંડળ દર્શન",
          descEn: "Children recite shlokas and kirtans during morning puja darshan.",
          descGu: "બાળકો દ્વારા શ્લોકગાન અને કીર્તન સાથે પ્રાતઃ પૂજા દર્શન.",
        },
        {
          venueId: "yogi-sabhagruh",
          timeSlotEn: "4:30 PM – 7:30 PM",
          timeSlotGu: "સાંજે ૪:૩૦ – ૭:૩૦",
          eventNameEn: "Bal Sanskar Cultural Presentation",
          eventNameGu: "બાળ સંસ્કાર સાંસ્કૃતિક રજૂઆત",
          descEn: "Joyful value-based performances by Balaks and Balikas of Rajkot.",
          descGu: "રાજકોટના બાળકો દ્વારા સંસ્કાર અને મૂલ્યોની આનંદદાયી રજૂઆત.",
        },
      ],
    },
    {
      titleEn: "Satsang Diksha Parayan",
      titleGu: "સત્સંગ દીક્ષા પારાયણ દિન",
      subtitleEn: "Abhishek, Parayan Discourse & Evening Sabha",
      subtitleGu: "અભિષેક, પારાયણ પ્રવચન અને સાંજની સભા",
      stops: [
        {
          venueId: "abhishek-mandapam",
          timeSlotEn: "8:00 AM – 9:30 AM",
          timeSlotGu: "સવારે ૮:૦૦ – ૯:૩૦",
          eventNameEn: "Morning Abhishek Prayers",
          eventNameGu: "પ્રાતઃ અભિષેક પ્રાર્થના",
          descEn: "Devotees offer water abhishek with prayers for inner purity.",
          descGu: "અંતઃકરણની શુદ્ધિ માટે પવિત્ર જળાભિષેક અને પ્રાર્થના.",
        },
        {
          venueId: "pramukh-swami-sabhagruh",
          timeSlotEn: "5:30 PM – 8:00 PM",
          timeSlotGu: "સાંજે ૫:૩૦ – ૮:૦૦",
          eventNameEn: "Satsang Diksha Vivaran",
          eventNameGu: "સત્સંગ દીક્ષા વિવરણ",
          descEn: "Learned sadhus explain practical verses of Satsang Diksha.",
          descGu: "વિદ્વાન સંતો દ્વારા સત્સંગ દીક્ષાના શ્લોકોનું સરળ અને જીવનઉપયોગી વિવરણ.",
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

  // Generate Days 3 through 19 (2 Jan 2027 – 18 Jan 2027) cleanly so full 31 Dec – 18 Jan span is ready!
  const start = new Date("2027-01-02T00:00:00Z");
  const guMonths = ["જાન્યુઆરી"];
  for (let i = 0; i < 17; i++) {
    const dayNum = i + 3; // 3..19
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
        subtitleEn: "Morning Puja, Concluding Sabha & Return to Main Entry Gate",
        subtitleGu: "પ્રાતઃ પૂજા, સમાપન સભા અને મુખ્ય પ્રવેશદ્વારથી મંગળ પ્રસ્થાન",
        published: true,
        sessions: [
          {
            id: `day-${dayNum}-s1`,
            venueId: "sant-niwas",
            order: 1,
            timeSlotEn: "6:30 AM – 7:45 AM",
            timeSlotGu: "સવારે ૬:૩૦ – ૭:૪૫",
            eventNameEn: "Final Morning Puja & Sant Milap",
            eventNameGu: "અંતિમ પ્રાતઃ પૂજા અને સંત મિલાપ",
            descriptionEn:
              "Concluding morning puja darshan and heartfelt blessings for all Rajkot volunteers.",
            descriptionGu:
              "સમાપન પ્રાતઃ પૂજા દર્શન અને રાજકોટના સર્વ સ્વયંસેવકોને હૃદયપૂર્વકના આશીર્વાદ.",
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
            venueId: "sabha-khand",
            order: 2,
            timeSlotEn: "9:00 AM – 10:30 AM",
            timeSlotGu: "સવારે ૯:૦૦ – ૧૦:૩૦",
            eventNameEn: "Concluding Ashirvad Sabha",
            eventNameGu: "સમાપન આશીર્વાદ સભા",
            descriptionEn:
              "Final collective blessings before Param Pujya Mahant Swami Maharaj departs for onward vicharan.",
            descriptionGu:
              "આગળના વિચરણ પૂર્વે પરમ પૂજ્ય મહંત સ્વામી મહારાજના સમાપન આશીર્વાદ.",
            darshanNotesEn: "Smruti summary & collective prayer across the Sabha Khand.",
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
            timeSlotEn: "10:45 AM – 11:15 AM",
            timeSlotGu: "સવારે ૧૦:૪૫ – ૧૧:૧૫",
            eventNameEn: "Mangal Prasthan from Main Gate",
            eventNameGu: "મુખ્ય પ્રવેશદ્વારથી મંગળ પ્રસ્થાન",
            descriptionEn:
              "Devotees bid an emotional, joyous farewell with kirtan and waving flags as the journey completes full circle.",
            descriptionGu:
              "કીર્તન અને ધજાપતાકાઓ સાથે ભક્તોની ભાવભીની વિદાય, ઉત્સવ યાત્રાનું પૂર્ણ ચક્ર.",
            darshanNotesEn: "Full circle back to Kalawad Road Main Entry Gate.",
            darshanNotesGu: "કાલાવડ રોડ મુખ્ય પ્રવેશદ્વાર પર યાત્રાની મંગળ પૂર્ણાહુતિ.",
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

  return days;
}

export function createInitialDataset(): UtsavDataset {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    config: {
      siteTitleEn: "BAPS Rajkot • Utsav Express",
      siteTitleGu: "બી.એ.પી.એસ. રાજકોટ • ઉત્સવ એક્સપ્રેસ",
      subtitleEn: "Param Pujya Mahant Swami Maharaj Rajkot Vicharan (31 Dec – 18 Jan)",
      subtitleGu: "પરમ પૂજ્ય મહંત સ્વામી મહારાજ રાજકોટ વિચરણ (૩૧ ડિસે. – ૧૮ જાન્યુ.)",
      domain: "bapsrajkot.org",
      defaultTheme: "evening",
      defaultLanguage: "en",
      autoTourSeconds: 12,
      enableSound: true,
      enableVoice: true,
    },
    venues: DEFAULT_VENUES,
    days: buildAllDays(),
  };
}
