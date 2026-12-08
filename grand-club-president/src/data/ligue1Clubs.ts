import type { Club, Coach, Player, PlayerPosition } from "../types/game";

let seq = 3001;
function mkP(
  name: string,
  position: PlayerPosition,
  age: number,
  ovr: number,
  valueM: number,
  wageK: number,
  nationality: string
): Player {
  return {
    id: `fra_${seq++}`,
    name,
    position,
    age,
    ovr,
    valueM,
    wageK,
    nationality,
    goals: 0,
    assists: 0,
    fitness: 96,
    injuredDays: 0,
  };
}

function mkC(
  id: string,
  name: string,
  nationality: string,
  ovr: number,
  style: Coach["style"],
  formation: string,
  feeM: number,
  wageK: number
): Coach {
  return { id, name, nationality, ovr, style, formation, feeM, wageK };
}

function buildSquad(
  tag: string,
  baseOvr: number,
  stars: [string, PlayerPosition, number, number, number, number, string][]
): Player[] {
  const list = stars.map(([n, p, a, o, v, w, nat]) => mkP(n, p, a, o, v, w, nat));
  const usedNames = new Set(list.map((p) => p.name));
  const fNames = ["لوكاس", "هوغو", "توماس", "ناثان", "إنزو", "ليو", "ثيو", "جوليان", "كليمان", "ماتيس", "آرثر", "ألكسيس", "رومان", "أنتوان", "ماكسيم", "بول"];
  const lNames = ["مارتن", "برنار", "دوبوا", "لوران", "مورو", "سيمون", "ميشيل", "غارسيا", "روكس", "بونيه", "ليروي", "ديفيد", "برتران", "جيرار", "فونتين", "شيفالييه"];
  const h = tag.split("").reduce((a, c) => a + c.charCodeAt(0) * 7, 0);
  const needed: Record<PlayerPosition, number> = { GK: 2, DEF: 5, MID: 5, FWD: 3 };
  (["GK", "DEF", "MID", "FWD"] as PlayerPosition[]).forEach((pos, pi) => {
    let count = list.filter((p) => p.position === pos).length;
    let idx = 0;
    while (count < needed[pos]) {
      const ovr = Math.max(66, baseOvr - 4 - (idx % 3));
      const val = Math.max(2, Math.round((ovr - 62) * 1.1));
      const wage = Math.max(15, Math.round(val * 2.9));
      const baseFn = h + pi * 3 + idx * 5;
      const baseLn = h * 2 + pi * 5 + idx * 3;
      let fullName = "";
      for (let attempt = 0; attempt < fNames.length * lNames.length; attempt++) {
        const fn = fNames[(baseFn + attempt) % fNames.length];
        const ln = lNames[(baseLn + Math.floor(attempt / fNames.length) + attempt * 3) % lNames.length];
        const cand = `${fn} ${ln}`;
        if (!usedNames.has(cand)) {
          fullName = cand;
          break;
        }
      }
      if (!fullName) fullName = `${fNames[0]} ${lNames[0]} ${list.length + 1}`;
      usedNames.add(fullName);
      list.push(mkP(fullName, pos, 20 + ((h + idx * 3) % 10), ovr, val, wage, "فرنسا"));
      count++;
      idx++;
    }
  });
  return list;
}

export function createLigue1Clubs(): Club[] {
  seq = 3001;
  return [
    {
      id: "psg",
      nameAr: "باريس سان جيرمان",
      nameEn: "Paris Saint-Germain",
      shortName: "PSG",
      cityAr: "باريس",
      stadiumNameAr: "حديقة الأمراء",
      stadiumCapacity: 47929,
      primaryColor: "#004170",
      secondaryColor: "#DA291C",
      accentColor: "#FFFFFF",
      budgetM: 250,
      reputation: 95,
      coach: mkC("co_psg", "لويس إنريكي", "إسبانيا", 91, "استحواذ", "4-3-3", 16, 220),
      players: [
        mkP("جيانلويجي دوناروما", "GK", 27, 89, 45, 230, "إيطاليا"),
        mkP("ماتفي سافونوف", "GK", 27, 81, 20, 80, "روسيا"),
        mkP("أشرف حكيمي", "DEF", 28, 89, 78, 225, "المغرب"),
        mkP("ماركينيوس", "DEF", 32, 87, 38, 230, "البرازيل"),
        mkP("نونو مينديز", "DEF", 24, 88, 76, 180, "البرتغال"),
        mkP("ويليان باتشو", "DEF", 25, 85, 58, 135, "الإكوادور"),
        mkP("فيتينيا", "MID", 26, 90, 92, 205, "البرتغال"),
        mkP("جواو نيفيز", "MID", 22, 88, 92, 155, "البرتغال"),
        mkP("وارن زائير إيمري", "MID", 20, 85, 78, 140, "فرنسا"),
        mkP("فابيان رويز", "MID", 30, 85, 40, 150, "إسبانيا"),
        mkP("عثمان ديمبيلي", "FWD", 29, 90, 82, 270, "فرنسا"),
        mkP("خفيتشا كفاراتسخيليا", "FWD", 25, 89, 95, 220, "جورجيا"),
        mkP("فيران توريس", "FWD", 26, 86, 68, 165, "إسبانيا"),
        mkP("ديزيري دوي", "FWD", 21, 86, 88, 140, "فرنسا"),
      ],
      facilities: { stadium: 9, training: 10, youth: 9, medical: 9, marketing: 10 },
    },
    {
      id: "marseille",
      nameAr: "أولمبيك مارسيليا",
      nameEn: "Olympique de Marseille",
      shortName: "OM",
      cityAr: "مارسيليا",
      stadiumNameAr: "فيلودروم",
      stadiumCapacity: 67394,
      primaryColor: "#FFFFFF",
      secondaryColor: "#2FAEE0",
      accentColor: "#F5C451",
      budgetM: 94,
      reputation: 85,
      coach: mkC("co_om", "روبرتو دي زيربي", "إيطاليا", 84, "استحواذ", "4-2-3-1", 9, 130),
      players: buildSquad("OM", 81, [
        ["جيفري دي لانج", "GK", 28, 79, 10, 50, "هولندا"],
        ["ليوناردو باليردي", "DEF", 27, 83, 35, 100, "الأرجنتين"],
        ["أمير موريلو", "DEF", 30, 80, 14, 70, "بنما"],
        ["بيير إيميل هويبيرغ", "MID", 31, 83, 25, 125, "الدنمارك"],
        ["إسماعيل بن ناصر", "MID", 28, 83, 28, 125, "الجزائر"],
        ["فالنتين رونجيه", "MID", 31, 80, 15, 80, "فرنسا"],
        ["ماسون غرينوود", "FWD", 25, 86, 62, 145, "إنجلترا"],
        ["أمين غويري", "FWD", 26, 83, 36, 105, "الجزائر"],
      ]),
      facilities: { stadium: 8, training: 7, youth: 7, medical: 7, marketing: 8 },
    },
    {
      id: "monaco",
      nameAr: "موناكو",
      nameEn: "AS Monaco",
      shortName: "ASM",
      cityAr: "موناكو",
      stadiumNameAr: "لويس الثاني",
      stadiumCapacity: 18523,
      primaryColor: "#E1000F",
      secondaryColor: "#FFFFFF",
      accentColor: "#F5C451",
      budgetM: 105,
      reputation: 84,
      coach: mkC("co_asm", "أدي هوتر", "النمسا", 82, "هجومي", "4-2-3-1", 8, 110),
      players: buildSquad("ASM", 80, [
        ["رادوسلاف ماييتسكي", "GK", 26, 79, 12, 55, "بولندا"],
        ["فاندرسون", "DEF", 25, 82, 32, 85, "البرازيل"],
        ["دينيس زكريا", "MID", 30, 83, 32, 110, "سويسرا"],
        ["ألكسندر غولوفين", "MID", 30, 82, 28, 105, "روسيا"],
        ["إلياس بن صغير", "MID", 21, 83, 52, 85, "المغرب"],
        ["ماغنيس أكليوش", "MID", 24, 83, 50, 85, "فرنسا"],
        ["ميكا بيريث", "FWD", 23, 82, 36, 80, "الدنمارك"],
      ]),
      facilities: { stadium: 6, training: 8, youth: 9, medical: 7, marketing: 7 },
    },
    {
      id: "lyon",
      nameAr: "أولمبيك ليون",
      nameEn: "Olympique Lyonnais",
      shortName: "OL",
      cityAr: "ليون",
      stadiumNameAr: "غروباما ستاديوم",
      stadiumCapacity: 59186,
      primaryColor: "#FFFFFF",
      secondaryColor: "#1D4ED8",
      accentColor: "#DC2626",
      budgetM: 84,
      reputation: 83,
      coach: mkC("co_ol", "باولو فونسيكا", "البرتغال", 81, "هجومي", "4-2-3-1", 7, 105),
      players: buildSquad("OL", 79, [
        ["لوكاس بيري", "GK", 28, 82, 20, 75, "البرازيل"],
        ["نيكولاس تاغليافيكو", "DEF", 34, 80, 10, 90, "الأرجنتين"],
        ["كورينتين توليسو", "MID", 32, 81, 14, 100, "فرنسا"],
        ["إرنست نواما", "FWD", 23, 82, 36, 85, "غانا"],
        ["جورج ميكاوتادزي", "FWD", 26, 81, 28, 85, "جورجيا"],
        ["ماليك فوفانا", "FWD", 21, 81, 38, 70, "بلجيكا"],
      ]),
      facilities: { stadium: 8, training: 8, youth: 9, medical: 7, marketing: 7 },
    },
    {
      id: "lille",
      nameAr: "ليل",
      nameEn: "LOSC Lille",
      shortName: "LIL",
      cityAr: "ليل",
      stadiumNameAr: "بيير موروا",
      stadiumCapacity: 50186,
      primaryColor: "#DC2626",
      secondaryColor: "#1E3A8A",
      accentColor: "#FFFFFF",
      budgetM: 74,
      reputation: 82,
      coach: mkC("co_lil", "برونو جينيسيو", "فرنسا", 81, "متوازن", "4-2-3-1", 6, 90),
      players: buildSquad("LIL", 79, [
        ["لوكاس شيفالييه", "GK", 23, 83, 36, 75, "فرنسا"],
        ["بافودي دياكيتي", "DEF", 24, 80, 26, 70, "فرنسا"],
        ["أنجيل غوميز", "MID", 24, 81, 30, 80, "إنجلترا"],
        ["إيدون زيغروفا", "FWD", 25, 82, 32, 85, "كوسوفو"],
      ]),
      facilities: { stadium: 7, training: 8, youth: 8, medical: 7, marketing: 7 },
    },
    {
      id: "nice",
      nameAr: "نيس",
      nameEn: "OGC Nice",
      shortName: "NIC",
      cityAr: "نيس",
      stadiumNameAr: "أليانز ريفييرا",
      stadiumCapacity: 36178,
      primaryColor: "#DC2626",
      secondaryColor: "#111827",
      accentColor: "#F5C451",
      budgetM: 68,
      reputation: 79,
      coach: mkC("co_nic", "فرانك هايس", "فرنسا", 80, "مرتدات", "3-4-3", 5, 80),
      players: buildSquad("NIC", 77, [
        ["مارسين بولكا", "GK", 25, 81, 22, 65, "بولندا"],
        ["هشام بوداوي", "MID", 25, 79, 16, 60, "الجزائر"],
        ["إيفان غيسان", "FWD", 23, 80, 24, 65, "ساحل العاج"],
      ]),
      facilities: { stadium: 7, training: 7, youth: 7, medical: 6, marketing: 6 },
    },
    {
      id: "lens",
      nameAr: "لانس",
      nameEn: "RC Lens",
      shortName: "LEN",
      cityAr: "لانس",
      stadiumNameAr: "بولارت ديليليس",
      stadiumCapacity: 38223,
      primaryColor: "#FACC15",
      secondaryColor: "#DC2626",
      accentColor: "#111827",
      budgetM: 56,
      reputation: 78,
      coach: mkC("co_len", "ويل ستيل", "إنجلترا", 78, "هجومي", "3-4-2-1", 4.5, 65),
      players: buildSquad("LEN", 76, [
        ["فاكوندو ميدينا", "DEF", 25, 80, 26, 70, "الأرجنتين"],
        ["نيل العيناوي", "MID", 23, 78, 16, 55, "المغرب"],
        ["فلوريان سوتوكا", "FWD", 34, 77, 6, 60, "فرنسا"],
      ]),
      facilities: { stadium: 7, training: 6, youth: 7, medical: 6, marketing: 6 },
    },
    {
      id: "brest",
      nameAr: "ستاد بريست",
      nameEn: "Stade Brestois",
      shortName: "BRE",
      cityAr: "بريست",
      stadiumNameAr: "فرانسيس لو بلي",
      stadiumCapacity: 15220,
      primaryColor: "#DC2626",
      secondaryColor: "#FFFFFF",
      accentColor: "#F5C451",
      budgetM: 46,
      reputation: 76,
      coach: mkC("co_sb29", "إريك روي", "فرنسا", 79, "متوازن", "4-3-3", 4, 60),
      players: buildSquad("SB29", 75, [
        ["ماركو بيزوت", "GK", 33, 79, 8, 55, "هولندا"],
        ["بيير ليس ميلو", "MID", 31, 80, 14, 65, "فرنسا"],
        ["لودوفيك أجورك", "FWD", 31, 78, 12, 60, "فرنسا"],
      ]),
      facilities: { stadium: 5, training: 6, youth: 6, medical: 5, marketing: 5 },
    },
    {
      id: "strasbourg",
      nameAr: "ستراسبورغ",
      nameEn: "RC Strasbourg",
      shortName: "STR",
      cityAr: "ستراسبورغ",
      stadiumNameAr: "لا مينو",
      stadiumCapacity: 26109,
      primaryColor: "#009FE3",
      secondaryColor: "#FFFFFF",
      accentColor: "#1E3A8A",
      budgetM: 58,
      reputation: 75,
      coach: mkC("co_str", "ليام روسينيور", "إنجلترا", 77, "هجومي", "3-4-2-1", 4, 60),
      players: buildSquad("STR", 75, [
        ["إيمانويل إيميغا", "FWD", 22, 79, 24, 55, "هولندا"],
      ]),
      facilities: { stadium: 6, training: 6, youth: 7, medical: 6, marketing: 5 },
    },
    {
      id: "toulouse",
      nameAr: "تولوز",
      nameEn: "Toulouse FC",
      shortName: "TFC",
      cityAr: "تولوز",
      stadiumNameAr: "تولوز البلدي",
      stadiumCapacity: 33150,
      primaryColor: "#5B21B6",
      secondaryColor: "#FFFFFF",
      accentColor: "#C4B5FD",
      budgetM: 42,
      reputation: 74,
      coach: mkC("co_tfc", "كارليس مارتينيز", "إسبانيا", 76, "متوازن", "3-4-3", 3.5, 55),
      players: buildSquad("TFC", 74, [
        ["غيوم ريست", "GK", 19, 79, 24, 48, "فرنسا"],
        ["زكريا أبو خلال", "FWD", 25, 78, 16, 55, "المغرب"],
      ]),
      facilities: { stadium: 6, training: 6, youth: 7, medical: 5, marketing: 5 },
    },
    {
      id: "rennes",
      nameAr: "رين",
      nameEn: "Stade Rennais",
      shortName: "REN",
      cityAr: "رين",
      stadiumNameAr: "روازون بارك",
      stadiumCapacity: 29778,
      primaryColor: "#DC2626",
      secondaryColor: "#111827",
      accentColor: "#F5C451",
      budgetM: 64,
      reputation: 77,
      coach: mkC("co_ren", "حبيب باي", "السنغال", 76, "متوازن", "3-4-3", 4, 65),
      players: buildSquad("REN", 75, [
        ["بريس سامبا", "GK", 30, 81, 18, 80, "فرنسا"],
        ["سيكو فوفانا", "MID", 29, 80, 18, 95, "ساحل العاج"],
        ["أرنو كاليمويندو", "FWD", 23, 79, 24, 70, "فرنسا"],
      ]),
      facilities: { stadium: 6, training: 7, youth: 8, medical: 6, marketing: 6 },
    },
    {
      id: "auxerre",
      nameAr: "أوكسير",
      nameEn: "AJ Auxerre",
      shortName: "AJA",
      cityAr: "أوكسير",
      stadiumNameAr: "آبي ديشامب",
      stadiumCapacity: 18541,
      primaryColor: "#FFFFFF",
      secondaryColor: "#2563EB",
      accentColor: "#60A5FA",
      budgetM: 32,
      reputation: 72,
      coach: mkC("co_aja", "كريستوف بيليسييه", "فرنسا", 75, "مرتدات", "5-4-1", 3, 45),
      players: buildSquad("AJA", 73, [
        ["دونوفان ليون", "GK", 32, 76, 6, 40, "غويانا"],
        ["غايتان بيران", "MID", 28, 77, 10, 48, "فرنسا"],
      ]),
      facilities: { stadium: 5, training: 5, youth: 7, medical: 5, marketing: 4 },
    },
    {
      id: "nantes",
      nameAr: "نانت",
      nameEn: "FC Nantes",
      shortName: "FCN",
      cityAr: "نانت",
      stadiumNameAr: "لا بوجوار",
      stadiumCapacity: 35322,
      primaryColor: "#FACC15",
      secondaryColor: "#16A34A",
      accentColor: "#FEF08A",
      budgetM: 34,
      reputation: 74,
      coach: mkC("co_fcn", "أنطوان كومبواريه", "فرنسا", 75, "دفاعي", "4-2-3-1", 3, 50),
      players: buildSquad("FCN", 73, [
        ["موسيس سيمون", "FWD", 29, 79, 14, 65, "نيجيريا"],
        ["مصطفى محمد", "FWD", 27, 78, 16, 60, "مصر"],
      ]),
      facilities: { stadium: 6, training: 5, youth: 7, medical: 5, marketing: 5 },
    },
    {
      id: "angers",
      nameAr: "أنجيه",
      nameEn: "Angers SCO",
      shortName: "ANG",
      cityAr: "أنجيه",
      stadiumNameAr: "ريمون كوبا",
      stadiumCapacity: 19800,
      primaryColor: "#111827",
      secondaryColor: "#FFFFFF",
      accentColor: "#F5C451",
      budgetM: 26,
      reputation: 70,
      coach: mkC("co_ang", "ألكسندر دوجو", "فرنسا", 73, "دفاعي", "4-2-3-1", 2.5, 40),
      players: buildSquad("ANG", 72, [
        ["يحيى فوفانا", "GK", 24, 78, 12, 42, "ساحل العاج"],
        ["حيماد عبدلي", "MID", 25, 78, 12, 45, "الجزائر"],
      ]),
      facilities: { stadium: 4, training: 5, youth: 6, medical: 4, marketing: 4 },
    },
    {
      id: "reims",
      nameAr: "ريمس",
      nameEn: "Stade de Reims",
      shortName: "REI",
      cityAr: "ريمس",
      stadiumNameAr: "أوغست ديلاون",
      stadiumCapacity: 21029,
      primaryColor: "#DC2626",
      secondaryColor: "#FFFFFF",
      accentColor: "#F5C451",
      budgetM: 34,
      reputation: 73,
      coach: mkC("co_rei", "سامبا دياوارا", "مالي", 74, "متوازن", "4-3-3", 3, 45),
      players: buildSquad("REI", 73, [
        ["يهفان ضيوف", "GK", 25, 78, 14, 48, "فرنسا"],
        ["جونيا إيتو", "FWD", 31, 79, 12, 65, "اليابان"],
        ["كيتو ناكامورا", "FWD", 24, 78, 18, 55, "اليابان"],
      ]),
      facilities: { stadium: 5, training: 6, youth: 6, medical: 5, marketing: 5 },
    },
    {
      id: "saint_etienne",
      nameAr: "سانت إتيان",
      nameEn: "AS Saint-Étienne",
      shortName: "ASSE",
      cityAr: "سانت إتيان",
      stadiumNameAr: "جوفروي غيشار",
      stadiumCapacity: 41965,
      primaryColor: "#16A34A",
      secondaryColor: "#FFFFFF",
      accentColor: "#F5C451",
      budgetM: 32,
      reputation: 74,
      coach: mkC("co_asse", "إيريك هورنيلاند", "النرويج", 74, "هجومي", "4-3-3", 3, 45),
      players: buildSquad("ASSE", 72, [
        ["غوتييه لارسونور", "GK", 28, 76, 8, 42, "فرنسا"],
        ["زوريكو دافيتاشفيلي", "FWD", 24, 77, 14, 48, "جورجيا"],
      ]),
      facilities: { stadium: 7, training: 5, youth: 7, medical: 5, marketing: 6 },
    },
    {
      id: "le_havre",
      nameAr: "لوهافر",
      nameEn: "Le Havre AC",
      shortName: "HAC",
      cityAr: "لوهافر",
      stadiumNameAr: "ستاد أوسيان",
      stadiumCapacity: 25178,
      primaryColor: "#1D4ED8",
      secondaryColor: "#38BDF8",
      accentColor: "#FFFFFF",
      budgetM: 24,
      reputation: 69,
      coach: mkC("co_hac", "ديدييه ديغار", "فرنسا", 73, "دفاعي", "4-3-3", 2.5, 38),
      players: buildSquad("HAC", 71, [
        ["أحمد حسن كوكا", "FWD", 32, 75, 5, 42, "مصر"],
        ["عبدولاي توريه", "MID", 31, 75, 6, 40, "غينيا"],
      ]),
      facilities: { stadium: 5, training: 5, youth: 7, medical: 4, marketing: 4 },
    },
    {
      id: "montpellier",
      nameAr: "مونبلييه",
      nameEn: "Montpellier HSC",
      shortName: "MHSC",
      cityAr: "مونبلييه",
      stadiumNameAr: "لا موسون",
      stadiumCapacity: 22000,
      primaryColor: "#1E3A8A",
      secondaryColor: "#EA580C",
      accentColor: "#FFFFFF",
      budgetM: 25,
      reputation: 71,
      coach: mkC("co_mhsc", "جان لويس غاسيه", "فرنسا", 74, "متوازن", "4-2-3-1", 2.5, 42),
      players: buildSquad("MHSC", 71, [
        ["بنجامين ليكومت", "GK", 33, 76, 6, 45, "فرنسا"],
        ["تيجي سافانييه", "MID", 33, 78, 9, 60, "فرنسا"],
      ]),
      facilities: { stadium: 5, training: 5, youth: 6, medical: 4, marketing: 4 },
    },
  ];
}
