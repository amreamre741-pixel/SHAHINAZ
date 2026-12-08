import type { Club, CoachStyle, LeagueId, Player, PlayerPosition, PlayerRole } from "../types/game";

interface PromoClubSeed {
  id: string;
  nameAr: string;
  nameEn: string;
  shortName: string;
  cityAr: string;
  stadiumAr: string;
  cap: number;
  c1: string;
  c2: string;
  c3: string;
  nat: string;
  baseOvr: number;
}

const PROMO_POOLS: Partial<Record<LeagueId, PromoClubSeed[]>> = {
  la_liga: [
    { id: "levante", nameAr: "ليفانتي", nameEn: "Levante UD", shortName: "LEV", cityAr: "فالنسيا", stadiumAr: "سيوتات دي فالنسيا", cap: 26354, c1: "#991B1B", c2: "#1E3A8A", c3: "#F5C451", nat: "إسبانيا", baseOvr: 75 },
    { id: "elche", nameAr: "إلتشي", nameEn: "Elche CF", shortName: "ELC", cityAr: "إلتشي", stadiumAr: "مارتينيز فاليرو", cap: 31388, c1: "#15803D", c2: "#FFFFFF", c3: "#86EFAC", nat: "إسبانيا", baseOvr: 74 },
    { id: "racing_santander", nameAr: "راسينغ سانتاندير", nameEn: "Racing Santander", shortName: "RAC", cityAr: "سانتاندير", stadiumAr: "إل ساردينيرو", cap: 22222, c1: "#16A34A", c2: "#FFFFFF", c3: "#BBF7D0", nat: "إسبانيا", baseOvr: 74 },
    { id: "real_zaragoza", nameAr: "ريال سرقسطة", nameEn: "Real Zaragoza", shortName: "ZAR", cityAr: "سرقسطة", stadiumAr: "لا روماريدا", cap: 33608, c1: "#2563EB", c2: "#FFFFFF", c3: "#93C5FD", nat: "إسبانيا", baseOvr: 74 },
    { id: "granada", nameAr: "غرناطة", nameEn: "Granada CF", shortName: "GRA", cityAr: "غرناطة", stadiumAr: "نويفو لوس كارمينيس", cap: 19336, c1: "#DC2626", c2: "#FFFFFF", c3: "#FCA5A5", nat: "إسبانيا", baseOvr: 75 },
    { id: "sporting_gijon", nameAr: "سبورتينغ خيخون", nameEn: "Sporting Gijón", shortName: "SPG", cityAr: "خيخون", stadiumAr: "إل مولينون", cap: 30000, c1: "#DC2626", c2: "#FFFFFF", c3: "#FCA5A5", nat: "إسبانيا", baseOvr: 74 },
  ],
  premier_league: [
    { id: "leeds_utd", nameAr: "ليدز يونايتد", nameEn: "Leeds United", shortName: "LEE", cityAr: "ليدز", stadiumAr: "إيلاند رود", cap: 37608, c1: "#FFFFFF", c2: "#1D4ED8", c3: "#FACC15", nat: "إنجلترا", baseOvr: 77 },
    { id: "burnley", nameAr: "بيرنلي", nameEn: "Burnley FC", shortName: "BUR", cityAr: "بيرنلي", stadiumAr: "تورف مور", cap: 21944, c1: "#7F1D1D", c2: "#38BDF8", c3: "#F5C451", nat: "إنجلترا", baseOvr: 76 },
    { id: "sunderland", nameAr: "سندرلاند", nameEn: "Sunderland AFC", shortName: "SUN", cityAr: "سندرلاند", stadiumAr: "ملعب النور", cap: 49000, c1: "#DC2626", c2: "#FFFFFF", c3: "#FCA5A5", nat: "إنجلترا", baseOvr: 76 },
    { id: "sheffield_utd", nameAr: "شيفيلد يونايتد", nameEn: "Sheffield United", shortName: "SHU", cityAr: "شيفيلد", stadiumAr: "برامول لين", cap: 32050, c1: "#DC2626", c2: "#111827", c3: "#FCA5A5", nat: "إنجلترا", baseOvr: 76 },
    { id: "middlesbrough", nameAr: "ميدلزبره", nameEn: "Middlesbrough", shortName: "MID", cityAr: "ميدلزبره", stadiumAr: "ريفرسايد", cap: 34742, c1: "#B91C1C", c2: "#FFFFFF", c3: "#FCA5A5", nat: "إنجلترا", baseOvr: 75 },
    { id: "coventry_city", nameAr: "كوفنتري سيتي", nameEn: "Coventry City", shortName: "COV", cityAr: "كوفنتري", stadiumAr: "سي بي إس أرينا", cap: 32609, c1: "#38BDF8", c2: "#1E3A8A", c3: "#BAE6FD", nat: "إنجلترا", baseOvr: 75 },
  ],
  serie_a: [
    { id: "sassuolo", nameAr: "ساسولو", nameEn: "US Sassuolo", shortName: "SAS", cityAr: "ساسولو", stadiumAr: "مابي ستاديوم", cap: 21525, c1: "#15803D", c2: "#111827", c3: "#86EFAC", nat: "إيطاليا", baseOvr: 76 },
    { id: "palermo", nameAr: "باليرمو", nameEn: "Palermo FC", shortName: "PAL", cityAr: "باليرمو", stadiumAr: "رينزو باربيرا", cap: 36365, c1: "#F472B6", c2: "#111827", c3: "#FBCFE8", nat: "إيطاليا", baseOvr: 75 },
    { id: "sampdoria", nameAr: "سامبدوريا", nameEn: "UC Sampdoria", shortName: "SAM", cityAr: "جنوى", stadiumAr: "لويجي فيراريس", cap: 36599, c1: "#2563EB", c2: "#DC2626", c3: "#93C5FD", nat: "إيطاليا", baseOvr: 75 },
    { id: "spezia", nameAr: "سبيزيا", nameEn: "Spezia Calcio", shortName: "SPE", cityAr: "لا سبيزيا", stadiumAr: "ألبرتو بيكو", cap: 11512, c1: "#FFFFFF", c2: "#111827", c3: "#CBD5E1", nat: "إيطاليا", baseOvr: 74 },
    { id: "cremonese", nameAr: "كريمونيزي", nameEn: "US Cremonese", shortName: "CRE", cityAr: "كريمونا", stadiumAr: "جيوفاني زيني", cap: 16003, c1: "#DC2626", c2: "#64748B", c3: "#FCA5A5", nat: "إيطاليا", baseOvr: 74 },
    { id: "bari", nameAr: "باري", nameEn: "SSC Bari", shortName: "BAR", cityAr: "باري", stadiumAr: "سان نيكولا", cap: 58270, c1: "#DC2626", c2: "#FFFFFF", c3: "#FCA5A5", nat: "إيطاليا", baseOvr: 74 },
  ],
  ligue_1: [
    { id: "paris_fc", nameAr: "باريس إف سي", nameEn: "Paris FC", shortName: "PFC", cityAr: "باريس", stadiumAr: "شارليتي", cap: 20000, c1: "#1E3A8A", c2: "#FFFFFF", c3: "#93C5FD", nat: "فرنسا", baseOvr: 76 },
    { id: "lorient", nameAr: "لوريان", nameEn: "FC Lorient", shortName: "LOR", cityAr: "لوريان", stadiumAr: "موستوار", cap: 18500, c1: "#F97316", c2: "#111827", c3: "#FDBA74", nat: "فرنسا", baseOvr: 75 },
    { id: "metz", nameAr: "ميتز", nameEn: "FC Metz", shortName: "MET", cityAr: "ميتز", stadiumAr: "سانت سيمفوريان", cap: 28786, c1: "#7F1D1D", c2: "#FFFFFF", c3: "#FCA5A5", nat: "فرنسا", baseOvr: 74 },
    { id: "guingamp", nameAr: "غانغان", nameEn: "EA Guingamp", shortName: "GUI", cityAr: "غانغان", stadiumAr: "رودورو", cap: 19033, c1: "#DC2626", c2: "#111827", c3: "#FCA5A5", nat: "فرنسا", baseOvr: 74 },
    { id: "bastia", nameAr: "باستيا", nameEn: "SC Bastia", shortName: "BAS", cityAr: "باستيا", stadiumAr: "أرمان سيزاري", cap: 16078, c1: "#2563EB", c2: "#FFFFFF", c3: "#93C5FD", nat: "فرنسا", baseOvr: 73 },
  ],
  bundesliga: [
    { id: "hamburger_sv", nameAr: "هامبورغ", nameEn: "Hamburger SV", shortName: "HSV", cityAr: "هامبورغ", stadiumAr: "فولكسبارك", cap: 57000, c1: "#2563EB", c2: "#FFFFFF", c3: "#93C5FD", nat: "ألمانيا", baseOvr: 76 },
    { id: "schalke_04", nameAr: "شالكه 04", nameEn: "FC Schalke 04", shortName: "S04", cityAr: "غلزنكيرشن", stadiumAr: "فيلتينس أرينا", cap: 62271, c1: "#1D4ED8", c2: "#FFFFFF", c3: "#60A5FA", nat: "ألمانيا", baseOvr: 76 },
    { id: "fc_koln", nameAr: "كولن", nameEn: "1. FC Köln", shortName: "KOE", cityAr: "كولن", stadiumAr: "راين إينرجي", cap: 50000, c1: "#DC2626", c2: "#FFFFFF", c3: "#FCA5A5", nat: "ألمانيا", baseOvr: 76 },
    { id: "hertha_berlin", nameAr: "هرتا برلين", nameEn: "Hertha BSC", shortName: "HER", cityAr: "برلين", stadiumAr: "الملعب الأولمبي", cap: 74475, c1: "#2563EB", c2: "#FFFFFF", c3: "#93C5FD", nat: "ألمانيا", baseOvr: 75 },
    { id: "hannover_96", nameAr: "هانوفر 96", nameEn: "Hannover 96", shortName: "H96", cityAr: "هانوفر", stadiumAr: "هاينز فون هايدن", cap: 49000, c1: "#B91C1C", c2: "#15803D", c3: "#FCA5A5", nat: "ألمانيا", baseOvr: 74 },
  ],
  liga_portugal: [
    { id: "pacos_ferreira", nameAr: "باسوش دي فيريرا", nameEn: "Paços de Ferreira", shortName: "PAC", cityAr: "فيريرا", stadiumAr: "ماتا ريال", cap: 9076, c1: "#EAB308", c2: "#15803D", c3: "#FEF08A", nat: "البرتغال", baseOvr: 71 },
    { id: "chaves", nameAr: "تشافيس", nameEn: "GD Chaves", shortName: "CHA", cityAr: "تشافيس", stadiumAr: "مانويل برانكو", cap: 8400, c1: "#DC2626", c2: "#1E3A8A", c3: "#FCA5A5", nat: "البرتغال", baseOvr: 71 },
    { id: "vizela", nameAr: "فيزيلا", nameEn: "FC Vizela", shortName: "VIZ", cityAr: "فيزيلا", stadiumAr: "فيزيلا", cap: 6000, c1: "#2563EB", c2: "#FFFFFF", c3: "#93C5FD", nat: "البرتغال", baseOvr: 70 },
    { id: "tondela", nameAr: "تونديلا", nameEn: "CD Tondela", shortName: "TON", cityAr: "تونديلا", stadiumAr: "جواو كاردوسو", cap: 5000, c1: "#15803D", c2: "#EAB308", c3: "#86EFAC", nat: "البرتغال", baseOvr: 70 },
  ],
  eredivisie: [
    { id: "vitesse", nameAr: "فيتيس أرنهيم", nameEn: "Vitesse", shortName: "VIT", cityAr: "أرنهيم", stadiumAr: "خيلريدوم", cap: 21248, c1: "#FACC15", c2: "#111827", c3: "#FEF08A", nat: "هولندا", baseOvr: 72 },
    { id: "volendam", nameAr: "فولندام", nameEn: "FC Volendam", shortName: "VOL", cityAr: "فولندام", stadiumAr: "كراس ستاديوم", cap: 7384, c1: "#F97316", c2: "#FFFFFF", c3: "#FDBA74", nat: "هولندا", baseOvr: 71 },
    { id: "excelsior", nameAr: "إكسلسيور", nameEn: "Excelsior", shortName: "EXC", cityAr: "روتردام", stadiumAr: "فان دونغي", cap: 4500, c1: "#DC2626", c2: "#111827", c3: "#FCA5A5", nat: "هولندا", baseOvr: 71 },
    { id: "cambuur", nameAr: "كامبور", nameEn: "SC Cambuur", shortName: "CAM", cityAr: "ليوفاردن", stadiumAr: "كامبور", cap: 15000, c1: "#FACC15", c2: "#2563EB", c3: "#FEF08A", nat: "هولندا", baseOvr: 71 },
  ],
  super_lig: [
    { id: "ankaragucu", nameAr: "أنقرة غوجو", nameEn: "MKE Ankaragücü", shortName: "ANK", cityAr: "أنقرة", stadiumAr: "إريامان", cap: 20560, c1: "#EAB308", c2: "#1E3A8A", c3: "#FEF08A", nat: "تركيا", baseOvr: 72 },
    { id: "karagumruk", nameAr: "فاتح كاراغومروك", nameEn: "Fatih Karagümrük", shortName: "KAR", cityAr: "إسطنبول", stadiumAr: "أتاتورك الأولمبي", cap: 74753, c1: "#DC2626", c2: "#111827", c3: "#FCA5A5", nat: "تركيا", baseOvr: 72 },
    { id: "kocaelispor", nameAr: "كوجالي سبور", nameEn: "Kocaelispor", shortName: "KOC", cityAr: "إزميت", stadiumAr: "كوجالي", cap: 34712, c1: "#15803D", c2: "#111827", c3: "#86EFAC", nat: "تركيا", baseOvr: 71 },
    { id: "genclerbirligi", nameAr: "غنتشلربيرليغي", nameEn: "Gençlerbirliği", shortName: "GEN", cityAr: "أنقرة", stadiumAr: "إريامان", cap: 20560, c1: "#B91C1C", c2: "#111827", c3: "#FCA5A5", nat: "تركيا", baseOvr: 71 },
  ],
  belgian_pro: [
    { id: "zulte_waregem", nameAr: "زولته فاريجيم", nameEn: "Zulte Waregem", shortName: "ZWA", cityAr: "فاريجيم", stadiumAr: "إيليندوس أرينا", cap: 12414, c1: "#991B1B", c2: "#15803D", c3: "#FCA5A5", nat: "بلجيكا", baseOvr: 72 },
    { id: "rwdm", nameAr: "مولينبيك", nameEn: "RWDM", shortName: "RWD", cityAr: "بروكسل", stadiumAr: "إدموند ماختنس", cap: 12266, c1: "#DC2626", c2: "#111827", c3: "#FCA5A5", nat: "بلجيكا", baseOvr: 71 },
    { id: "eupen", nameAr: "يوبين", nameEn: "KAS Eupen", shortName: "EUP", cityAr: "يوبين", stadiumAr: "كهرفيغ", cap: 8363, c1: "#111827", c2: "#FFFFFF", c3: "#CBD5E1", nat: "بلجيكا", baseOvr: 70 },
  ],
  saudi_pro: [
    { id: "neom_sc", nameAr: "نيوم إس سي", nameEn: "NEOM SC", shortName: "NEO", cityAr: "تبوك", stadiumAr: "ملعب نيوم", cap: 25000, c1: "#06B6D4", c2: "#0F172A", c3: "#67E8F9", nat: "السعودية", baseOvr: 74 },
    { id: "al_hazem", nameAr: "الحزم", nameEn: "Al-Hazem", shortName: "HAZ", cityAr: "الرس", stadiumAr: "ملعب الحزم", cap: 8000, c1: "#DC2626", c2: "#EAB308", c3: "#FCA5A5", nat: "السعودية", baseOvr: 71 },
    { id: "abha_fc", nameAr: "أبها", nameEn: "Abha Club", shortName: "ABH", cityAr: "أبها", stadiumAr: "ملعب الأمير سلطان", cap: 20000, c1: "#DC2626", c2: "#2563EB", c3: "#FCA5A5", nat: "السعودية", baseOvr: 71 },
    { id: "al_tai", nameAr: "الطائي", nameEn: "Al-Tai", shortName: "TAI", cityAr: "حائل", stadiumAr: "ملعب الأمير عبدالعزيز", cap: 12000, c1: "#64748B", c2: "#FFFFFF", c3: "#CBD5E1", nat: "السعودية", baseOvr: 70 },
  ],
};

const GEN_FN = ["أليكس", "لوكاس", "ماتيو", "ماركو", "ديفيد", "دانيال", "نيكولاس", "أدريان", "إيمانويل", "سفيان", "يوسف", "توماس"];
const GEN_LN = ["سيلفا", "مارتينيز", "كوستا", "فيشر", "مولر", "روسي", "مورينو", "نوفاك", "دياز", "سانتوس", "لامبرت", "فاغنر"];

export function buildPromotedClub(seed: PromoClubSeed, season: number): Club {
  const slots: { pos: PlayerPosition; role: PlayerRole }[] = [
    { pos: "GK", role: "GK" },
    { pos: "GK", role: "GK" },
    { pos: "DEF", role: "LB" },
    { pos: "DEF", role: "CB" },
    { pos: "DEF", role: "CB" },
    { pos: "DEF", role: "RB" },
    { pos: "DEF", role: "CB" },
    { pos: "MID", role: "CDM" },
    { pos: "MID", role: "CM" },
    { pos: "MID", role: "CAM" },
    { pos: "MID", role: "CM" },
    { pos: "FWD", role: "LW" },
    { pos: "FWD", role: "CF" },
    { pos: "FWD", role: "RW" },
    { pos: "FWD", role: "CF" },
  ];

  let h = (seed.id.length * 131 + season * 17) >>> 0;
  const rng = () => {
    h = (h * 1664525 + 1013904223) >>> 0;
    return h / 4294967296;
  };

  const usedNames = new Set<string>();
  const players: Player[] = slots.map((sl, i) => {
    const startFnIdx = Math.floor(rng() * GEN_FN.length);
    const startLnIdx = Math.floor(rng() * GEN_LN.length);
    let fullName = "";
    for (let attempt = 0; attempt < Math.max(64, GEN_FN.length * GEN_LN.length); attempt++) {
      const fn = GEN_FN[(startFnIdx + attempt) % GEN_FN.length];
      const ln = GEN_LN[(startLnIdx + Math.floor(attempt / GEN_FN.length) + attempt * 3) % GEN_LN.length];
      const cand = `${fn} ${ln}`;
      if (!usedNames.has(cand)) {
        fullName = cand;
        break;
      }
    }
    if (!fullName) fullName = `${GEN_FN[0]} ${GEN_LN[0]} ${i + 1}`;
    usedNames.add(fullName);

    const ovr = Math.max(66, Math.min(81, seed.baseOvr - 2 + Math.floor(rng() * 5)));
    const valM = Math.max(1.2, Math.round(Math.pow(Math.max(1, ovr - 60), 1.4) * 0.16 * 10) / 10);
    return {
      id: `${seed.id}_p${season}_${i + 1}`,
      name: fullName,
      position: sl.pos,
      role: sl.role,
      age: 19 + Math.floor(rng() * 12),
      ovr,
      valueM: valM,
      wageK: Math.max(12, Math.round(valM * 2.5 + 8)),
      nationality: seed.nat,
      goals: 0,
      assists: 0,
      fitness: 96,
      injuredDays: 0,
      contractYears: 2 + (i % 3),
      morale: 80,
    };
  });

  const styles: CoachStyle[] = ["متوازن", "مرتدات", "هجومي", "دفاعي"];
  return {
    id: seed.id,
    nameAr: seed.nameAr,
    nameEn: seed.nameEn,
    shortName: seed.shortName,
    cityAr: seed.cityAr,
    stadiumNameAr: seed.stadiumAr,
    stadiumCapacity: seed.cap,
    primaryColor: seed.c1,
    secondaryColor: seed.c2,
    accentColor: seed.c3,
    budgetM: Math.max(18, Math.round((seed.baseOvr - 64) * 3.2)),
    reputation: Math.min(82, seed.baseOvr + 1),
    coach: {
      id: `co_${seed.id}_${season}`,
      name: `${GEN_FN[Math.floor(rng() * GEN_FN.length)]} ${GEN_LN[Math.floor(rng() * GEN_LN.length)]}`,
      nationality: seed.nat,
      ovr: Math.max(71, seed.baseOvr - 1),
      style: styles[Math.floor(rng() * styles.length)],
      formation: "4-3-3",
      feeM: 2.0,
      wageK: 32,
    },
    players,
    facilities: { stadium: 5, training: 5, youth: 4, medical: 5, marketing: 5 },
  };
}

export function getPromotedClubsForLeague(
  leagueId: LeagueId,
  existingIds: Set<string>,
  count: number,
  season: number
): Club[] {
  const pool = PROMO_POOLS[leagueId];
  if (!pool || pool.length === 0 || count <= 0) return [];
  const available = pool.filter((s) => !existingIds.has(s.id));
  const out: Club[] = [];
  for (let i = 0; i < Math.min(count, available.length); i++) {
    out.push(buildPromotedClub(available[i], season));
  }
  return out;
}
