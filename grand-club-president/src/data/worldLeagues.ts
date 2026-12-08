import type { Club, Coach, CoachStyle, MythicTraitId, Player, PlayerPosition, PlayerRole } from "../types/game";

type StarSpec = [
  name: string,
  pos: PlayerPosition,
  age: number,
  ovr: number,
  valM: number,
  wageK: number,
  nat: string,
  role?: PlayerRole,
  mythic?: MythicTraitId
];

function mkC(
  id: string,
  name: string,
  nationality: string,
  ovr: number,
  style: CoachStyle,
  formation: string,
  feeM: number,
  wageK: number
): Coach {
  return { id, name, nationality, ovr, style, formation, feeM, wageK };
}

function buildWorldClub(
  id: string,
  nameAr: string,
  nameEn: string,
  shortName: string,
  cityAr: string,
  stadiumNameAr: string,
  stadiumCapacity: number,
  primaryColor: string,
  secondaryColor: string,
  accentColor: string,
  budgetM: number,
  reputation: number,
  coach: Coach,
  baseOvr: number,
  stars: StarSpec[],
  defaultNat: string,
  firstNames: string[],
  lastNames: string[],
  facBase = 6
): Club {
  const players: Player[] = stars.map((s, idx) => ({
    id: `${id}_s${idx + 1}`,
    name: s[0],
    position: s[1],
    ...(s[7] ? { role: s[7] } : {}),
    age: s[2],
    ovr: s[3],
    valueM: s[4],
    wageK: s[5],
    nationality: s[6],
    goals: 0,
    assists: 0,
    fitness: 96,
    injuredDays: 0,
    contractYears: 2 + (idx % 3),
    morale: 80,
    ...(s[8] ? { mythicTrait: s[8], potential: 99 } : {}),
  }));

  const needSlots: { pos: PlayerPosition; role: PlayerRole }[] = [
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

  let seed = id.split("").reduce((a, ch) => a * 31 + ch.charCodeAt(0), 17) >>> 0;
  const nextR = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const usedNames = new Set(players.map((p) => p.name));
  let idx = 0;
  for (const slot of needSlots) {
    const haveCount = players.filter((p) => p.position === slot.pos).length;
    const targetCount = slot.pos === "GK" ? 2 : slot.pos === "DEF" ? 5 : slot.pos === "MID" ? 4 : 4;
    if (haveCount >= targetCount) continue;
    const startFnIdx = Math.floor(nextR() * firstNames.length);
    const startLnIdx = Math.floor(nextR() * lastNames.length);
    let fullName = "";
    for (let attempt = 0; attempt < Math.max(64, firstNames.length * lastNames.length); attempt++) {
      const fn = firstNames[(startFnIdx + attempt) % firstNames.length];
      const ln = lastNames[(startLnIdx + Math.floor(attempt / firstNames.length) + attempt * 3) % lastNames.length];
      const cand = `${fn} ${ln}`;
      if (!usedNames.has(cand)) {
        fullName = cand;
        break;
      }
    }
    if (!fullName) fullName = `${firstNames[0]} ${lastNames[0]} ${players.length + 1}`;
    usedNames.add(fullName);
    const age = 19 + Math.floor(nextR() * 12);
    const ovr = Math.max(63, Math.min(84, baseOvr - 3 + Math.floor(nextR() * 6)));
    const valM = Math.max(0.8, Math.round(Math.pow(Math.max(1, ovr - 60), 1.45) * 0.16 * 10) / 10);
    const wageK = Math.max(10, Math.round(valM * 2.6 + 8));
    idx++;
    players.push({
      id: `${id}_r${idx}`,
      name: fullName,
      position: slot.pos,
      role: slot.role,
      age,
      ovr,
      valueM: valM,
      wageK,
      nationality: defaultNat,
      goals: 0,
      assists: 0,
      fitness: 95,
      injuredDays: 0,
      contractYears: 2 + (idx % 3),
      morale: 76,
    });
  }

  return {
    id,
    nameAr,
    nameEn,
    shortName,
    cityAr,
    stadiumNameAr,
    stadiumCapacity,
    primaryColor,
    secondaryColor,
    accentColor,
    budgetM,
    reputation,
    coach,
    players,
    facilities: {
      stadium: facBase,
      training: facBase,
      youth: Math.max(3, facBase - 1),
      medical: facBase,
      marketing: facBase,
    },
  };
}

const SA_FN = ["سالم", "فهد", "عبدالله", "محمد", "سعود", "فيصل", "ناصر", "سلطان", "خالد", "علي", "ياسر", "تركي", "نواف", "زياد"];
const SA_LN = ["الدوسري", "الشهري", "الحربي", "الغامدي", "القحطاني", "العتيبي", "المالكي", "الشمري", "الزهراني", "العنزي", "البريك", "الفرج"];

const US_FN = ["تايلور", "جوردان", "براندون", "مايلز", "أليكس", "دييغو", "كارلوس", "دانيال", "جاك", "إيثان", "ليام", "نواه", "كريستيان", "كيفن"];
const US_LN = ["موريس", "بوسيو", "أكوستا", "وايت", "زيمرمان", "روبنسون", "كلاين", "مارتينيز", "راميريز", "فاسكيز", "ميلر", "توريس"];

export function createSaudiProLeagueClubs(): Club[] {
  const sc = (
    id: string,
    nameAr: string,
    nameEn: string,
    shortName: string,
    cityAr: string,
    stadium: string,
    cap: number,
    c1: string,
    c2: string,
    c3: string,
    budget: number,
    rep: number,
    coach: Coach,
    baseOvr: number,
    stars: StarSpec[],
    fac: number
  ) => buildWorldClub(id, nameAr, nameEn, shortName, cityAr, stadium, cap, c1, c2, c3, budget, rep, coach, baseOvr, stars, "السعودية", SA_FN, SA_LN, fac);

  return [
    sc("al_hilal", "الهلال السعودي", "Al-Hilal", "HIL", "الرياض", "المملكة أرينا", 30000, "#1D4ED8", "#FFFFFF", "#60A5FA", 190, 90, mkC("co_hil", "خورخي خيسوس", "البرتغال", 86, "هجومي", "4-2-3-1", 7, 130), 82, [
      ["ألكسندر ميتروفيتش", "FWD", 31, 86, 36, 220, "صربيا", "CF"],
      ["سيرجي ميلينكوفيتش سافيتش", "MID", 31, 86, 38, 230, "صربيا", "CM"],
      ["روبن نيفيز", "MID", 29, 85, 42, 210, "البرتغال", "CDM"],
      ["جواو كانسيلو", "DEF", 32, 85, 30, 200, "البرتغال", "RB"],
      ["مالكوم", "FWD", 29, 84, 34, 190, "البرازيل", "RW"],
      ["سالم الدوسري", "FWD", 34, 83, 18, 160, "السعودية", "LW"],
      ["خاليدو كوليبالي", "DEF", 35, 83, 16, 195, "السنغال", "CB"],
      ["ياسين بونو", "GK", 35, 85, 22, 180, "المغرب", "GK"],
    ], 9),
    sc("al_nassr", "النصر السعودي", "Al-Nassr", "NAS", "الرياض", "الأول بارك", 25000, "#FACC15", "#1E3A8A", "#FEF08A", 185, 90, mkC("co_nas", "ستيفانو بيولي", "إيطاليا", 84, "هجومي", "4-2-3-1", 6, 120), 81, [
      ["كريستيانو رونالدو", "FWD", 41, 88, 35, 320, "البرتغال", "CF", "goat_cr7"],
      ["ساديو ماني", "FWD", 34, 84, 24, 220, "السنغال", "LW"],
      ["مارسيلو بروزوفيتش", "MID", 33, 84, 22, 200, "كرواتيا", "CDM"],
      ["إيمريك لابورت", "DEF", 32, 84, 26, 195, "إسبانيا", "CB"],
      ["أوتافيو", "MID", 31, 83, 25, 175, "البرتغال", "CAM"],
      ["محمد سيماكان", "DEF", 26, 82, 32, 140, "فرنسا", "CB"],
      ["بينتو", "GK", 27, 82, 20, 110, "البرازيل", "GK"],
    ], 9),
    sc("al_ittihad", "الاتحاد السعودي", "Al-Ittihad", "ITT", "جدة", "الجوهرة المشعة", 62000, "#EAB308", "#111827", "#FEF08A", 170, 88, mkC("co_itt", "لوران بلان", "فرنسا", 83, "استحواذ", "4-3-3", 5.5, 115), 80, [
      ["كريم بنزيما", "FWD", 38, 86, 22, 290, "فرنسا", "CF"],
      ["نغولو كانتي", "MID", 35, 85, 20, 230, "فرنسا", "CDM"],
      ["موسى ديابي", "FWD", 27, 85, 52, 185, "فرنسا", "RW"],
      ["فابينيو", "MID", 32, 83, 22, 180, "البرازيل", "CDM"],
      ["حسام عوار", "MID", 28, 82, 24, 140, "الجزائر", "CAM"],
      ["ستيفن بيرغوين", "FWD", 28, 82, 25, 145, "هولندا", "LW"],
      ["بريدراغ رايكوفيتش", "GK", 30, 82, 16, 110, "صربيا", "GK"],
    ], 8),
    sc("al_ahli_sa", "الأهلي السعودي", "Al-Ahli", "AHL", "جدة", "الجوهرة المشعة", 62000, "#059669", "#FFFFFF", "#6EE7B7", 160, 86, mkC("co_ahl", "ماتياس يايسله", "ألمانيا", 82, "ضغط عالٍ" as CoachStyle, "4-2-3-1", 5, 105), 80, [
      ["رياض محرز", "FWD", 35, 85, 22, 220, "الجزائر", "RW"],
      ["إيفان توني", "FWD", 30, 84, 42, 190, "إنجلترا", "CF"],
      ["فرانك كيسي", "MID", 29, 83, 28, 175, "ساحل العاج", "CM"],
      ["روبرتو فيرمينو", "FWD", 34, 81, 14, 165, "البرازيل", "CF"],
      ["غابري فيغا", "MID", 24, 81, 32, 130, "إسبانيا", "CAM"],
      ["روجر إيبانيز", "DEF", 27, 82, 28, 135, "البرازيل", "CB"],
      ["إدوارد ميندي", "GK", 34, 83, 15, 145, "السنغال", "GK"],
    ], 8),
    sc("al_qadsiah", "القادسية", "Al-Qadsiah", "QAD", "الخبر", "ملعب الأمير محمد بن فهد", 26000, "#DC2626", "#FACC15", "#FCA5A5", 110, 80, mkC("co_qad", "ميتشيل", "إسبانيا", 80, "استحواذ", "4-3-3", 4, 85), 77, [
      ["بيير إيميريك أوباميانغ", "FWD", 37, 82, 12, 150, "الغابون", "CF"],
      ["ناتشو فرنانديز", "DEF", 36, 82, 10, 140, "إسبانيا", "CB"],
      ["كوين كاستيلس", "GK", 34, 83, 14, 120, "بلجيكا", "GK"],
    ], 7),
    sc("al_shabab", "الشباب", "Al-Shabab", "SHB", "الرياض", "ملعب نادي الشباب", 15000, "#111827", "#FFFFFF", "#F5C451", 75, 79, mkC("co_shb", "فيتور بيريرا", "البرتغال", 79, "متوازن", "3-5-2", 3.5, 70), 76, [
      ["يانيك كاراسكو", "FWD", 32, 82, 18, 145, "بلجيكا", "LW"],
    ], 7),
    sc("al_ettifaq", "الاتفاق", "Al-Ettifaq", "ETT", "الدمام", "ملعب الاتفاق", 15000, "#15803D", "#DC2626", "#86EFAC", 65, 77, mkC("co_ett", "سعد الشهري", "السعودية", 76, "مرتدات", "4-3-3", 2.5, 55), 75, [
      ["جورجينيو فينالدوم", "MID", 35, 80, 10, 130, "هولندا", "CM"],
    ], 6),
    sc("al_taawoun", "التعاون", "Al-Taawoun", "TAW", "بريدة", "ملعب الملك عبدالله", 25000, "#EAB308", "#1E3A8A", "#FEF08A", 45, 75, mkC("co_taw", "رودولفو أروابارينا", "الأرجنتين", 76, "متوازن", "4-2-3-1", 2, 42), 74, [], 6),
    sc("al_fateh", "الفتح", "Al-Fateh", "FAT", "الأحساء", "ملعب الأمير عبدالله بن جلوي", 20000, "#2563EB", "#FFFFFF", "#93C5FD", 35, 73, mkC("co_fat", "جوزيه غوميز", "البرتغال", 75, "هجومي", "4-3-3", 1.8, 36), 73, [], 5),
    sc("al_khaleej", "الخليج", "Al-Khaleej", "KHL", "سيهات", "ملعب الأمير محمد بن فهد", 26000, "#FACC15", "#15803D", "#FEF08A", 30, 72, mkC("co_khl", "جورجوس دونيس", "اليونان", 75, "مرتدات", "4-4-2", 1.5, 32), 72, [], 5),
    sc("al_fayha", "الفيحاء", "Al-Fayha", "FAY", "المجمعة", "مدينة المجمعة الرياضية", 7000, "#F97316", "#2563EB", "#FDBA74", 28, 72, mkC("co_fay", "بيدرو إيمانويل", "البرتغال", 74, "دفاعي", "5-3-2", 1.4, 30), 72, [], 5),
    sc("damac", "ضمك", "Damac", "DAM", "خميس مشيط", "ملعب الأمير سلطان", 20000, "#DC2626", "#FACC15", "#FCA5A5", 28, 72, mkC("co_dam", "كوزمين كونترا", "رومانيا", 75, "مرتدات", "4-2-3-1", 1.5, 30), 72, [], 5),
    sc("al_riyadh", "الرياض", "Al-Riyadh", "RIY", "الرياض", "ملعب الأمير فيصل بن فهد", 22000, "#DC2626", "#111827", "#FCA5A5", 26, 71, mkC("co_riy", "صبري لموشي", "فرنسا", 74, "دفاعي", "4-4-2", 1.4, 28), 71, [], 5),
    sc("al_raed", "الرائد", "Al-Raed", "RAE", "بريدة", "ملعب الملك عبدالله", 25000, "#B91C1C", "#111827", "#FCA5A5", 25, 71, mkC("co_rae", "أودير هيلمان", "البرازيل", 74, "متوازن", "4-2-3-1", 1.3, 28), 71, [], 5),
    sc("al_okhdood", "الأخدود", "Al-Okhdood", "OKH", "نجران", "ملعب الأمير هذلول", 12000, "#2563EB", "#FFFFFF", "#93C5FD", 22, 70, mkC("co_okh", "ستيبان توماس", "كرواتيا", 73, "دفاعي", "5-3-2", 1.2, 24), 70, [], 4),
    sc("al_orobah", "العروبة", "Al-Orobah", "ORO", "سكاكا", "ملعب جامعة الجوف", 8500, "#EAB308", "#15803D", "#FEF08A", 20, 69, mkC("co_oro", "ألفارو باتشيكو", "البرتغال", 73, "مرتدات", "4-4-2", 1.1, 22), 69, [], 4),
    sc("al_kholood", "الخلود", "Al-Kholood", "KHO", "الرس", "ملعب نادي الحزم", 8000, "#DC2626", "#15803D", "#FCA5A5", 20, 69, mkC("co_kho", "نور الدين زكري", "الجزائر", 73, "دفاعي", "4-4-2", 1.1, 22), 69, [], 4),
    sc("al_wehda", "الوحدة", "Al-Wehda", "WEH", "مكة المكرمة", "ملعب الملك عبدالعزيز", 38000, "#DC2626", "#FFFFFF", "#FCA5A5", 22, 70, mkC("co_weh", "جوزيف زينباور", "ألمانيا", 73, "متوازن", "4-2-3-1", 1.2, 24), 70, [], 5),
  ].map((c) => ({
    ...c,
    coach: {
      ...c.coach,
      style: (["هجومي", "استحواذ", "متوازن", "مرتدات", "دفاعي"].includes(c.coach.style) ? c.coach.style : "هجومي") as CoachStyle,
    },
  }));
}

export function createMLSClubs(): Club[] {
  const mc = (
    id: string,
    nameAr: string,
    nameEn: string,
    shortName: string,
    cityAr: string,
    stadium: string,
    cap: number,
    c1: string,
    c2: string,
    c3: string,
    budget: number,
    rep: number,
    coach: Coach,
    baseOvr: number,
    stars: StarSpec[],
    fac: number
  ) => buildWorldClub(id, nameAr, nameEn, shortName, cityAr, stadium, cap, c1, c2, c3, budget, rep, coach, baseOvr, stars, "أمريكا", US_FN, US_LN, fac);

  return [
    mc("inter_miami", "إنتر ميامي", "Inter Miami", "MIA", "ميامي", "تشيس ستاديوم", 21550, "#F472B6", "#111827", "#FBCFE8", 130, 88, mkC("co_mia", "خافيير ماسكيرانو", "الأرجنتين", 81, "استحواذ", "4-3-3", 4.5, 95), 78, [
      ["ليونيل ميسي", "FWD", 39, 90, 42, 310, "الأرجنتين", "RW", "goat_pulga"],
      ["لويس سواريز", "FWD", 39, 83, 10, 150, "أوروغواي", "CF"],
      ["سيرجيو بوسكيتس", "MID", 37, 82, 8, 140, "إسبانيا", "CDM"],
      ["جوردي ألبا", "DEF", 37, 82, 9, 130, "إسبانيا", "LB"],
    ], 8),
    mc("lafc", "لوس أنجلوس إف سي", "LAFC", "LAFC", "لوس أنجلوس", "BMO ستاديوم", 22000, "#111827", "#F5C451", "#FDE68A", 85, 82, mkC("co_lafc", "ستيف تشيروندولو", "أمريكا", 80, "هجومي", "4-3-3", 3.5, 70), 77, [
      ["أوليفييه جيرو", "FWD", 39, 81, 8, 125, "فرنسا", "CF"],
      ["هوغو لوريس", "GK", 39, 82, 7, 110, "فرنسا", "GK"],
      ["دينيس بوانغا", "FWD", 31, 81, 18, 95, "الغابون", "LW"],
    ], 8),
    mc("la_galaxy", "لوس أنجلوس غالاكسي", "LA Galaxy", "LAG", "لوس أنجلوس", "ديغنيتي هيلث بارك", 27000, "#FFFFFF", "#1E3A8A", "#FACC15", 80, 82, mkC("co_lag", "غريغ فاني", "أمريكا", 79, "استحواذ", "4-3-3", 3.2, 68), 77, [
      ["ماركو رويس", "MID", 37, 82, 10, 130, "ألمانيا", "CAM"],
      ["ريكي بويج", "MID", 26, 82, 26, 110, "إسبانيا", "CM"],
    ], 8),
    mc("columbus_crew", "كولومبوس كرو", "Columbus Crew", "CLB", "كولومبوس", "لوور دوت كوم فيلد", 20371, "#FACC15", "#111827", "#FEF08A", 65, 80, mkC("co_clb", "ويلفريد نانسي", "فرنسا", 81, "استحواذ", "3-5-2", 3.5, 70), 76, [
      ["كوتشو هيرنانديز", "FWD", 27, 81, 22, 95, "كولومبيا", "CF"],
    ], 7),
    mc("fc_cincinnati", "إف سي سينسيناتي", "FC Cincinnati", "CIN", "سينسيناتي", "TQL ستاديوم", 26000, "#F97316", "#1E3A8A", "#FDBA74", 60, 79, mkC("co_cin", "بات نونان", "أمريكا", 78, "متوازن", "3-5-2", 2.8, 58), 75, [
      ["لوسيانو أكوستا", "MID", 32, 81, 16, 95, "الأرجنتين", "CAM"],
    ], 7),
    mc("seattle_sounders", "سياتل ساوندرز", "Seattle Sounders", "SEA", "سياتل", "لومن فيلد", 68740, "#22C55E", "#1E3A8A", "#86EFAC", 60, 80, mkC("co_sea", "برايان شميتزر", "أمريكا", 78, "متوازن", "4-2-3-1", 2.8, 58), 75, [], 8),
    mc("nycfc", "نيويورك سيتي", "New York City FC", "NYC", "نيويورك", "يانكي ستاديوم", 46537, "#38BDF8", "#1E3A8A", "#BAE6FD", 62, 79, mkC("co_nyc", "باسكال يانسن", "هولندا", 78, "استحواذ", "4-3-3", 2.6, 55), 75, [], 7),
    mc("ny_redbulls", "نيويورك ريد بولز", "NY Red Bulls", "RBNY", "نيويورك", "ريد بول أرينا", 25000, "#DC2626", "#FFFFFF", "#FCA5A5", 55, 78, mkC("co_rbny", "ساندرو شوارتز", "ألمانيا", 77, "هجومي", "4-2-3-1", 2.5, 52), 74, [], 7),
    mc("atlanta_utd", "أتلانتا يونايتد", "Atlanta United", "ATL", "أتلانتا", "مرسيدس بنز ستاديوم", 71000, "#991B1B", "#111827", "#F5C451", 65, 79, mkC("co_atl", "روني ديلا", "النرويج", 77, "هجومي", "4-3-3", 2.5, 55), 74, [], 8),
    mc("orlando_city", "أورلاندو سيتي", "Orlando City", "ORL", "أورلاندو", "إنتر آند كو ستاديوم", 25500, "#7C3AED", "#F5C451", "#DDD6FE", 48, 76, mkC("co_orl", "أوسكار باريخا", "كولومبيا", 76, "مرتدات", "4-2-3-1", 2.2, 46), 74, [], 6),
    mc("houston_dynamo", "هيوستن دينامو", "Houston Dynamo", "HOU", "هيوستن", "شيل إنرجي ستاديوم", 22039, "#F97316", "#111827", "#FDBA74", 44, 75, mkC("co_hou", "بن أولسن", "أمريكا", 75, "استحواذ", "4-3-3", 2.0, 42), 73, [], 6),
    mc("minnesota_utd", "مينيسوتا يونايتد", "Minnesota United", "MIN", "مينيسوتا", "أليانز فيلد", 19400, "#64748B", "#38BDF8", "#CBD5E1", 42, 75, mkC("co_min", "إريك رامزي", "ويلز", 75, "مرتدات", "5-3-2", 2.0, 42), 73, [], 6),
    mc("charlotte_fc", "شارلوت إف سي", "Charlotte FC", "CLT", "شارلوت", "بنك أوف أمريكا ستاديوم", 74867, "#0284C7", "#111827", "#7DD3FC", 46, 75, mkC("co_clt", "دين سميث", "إنجلترا", 76, "دفاعي", "4-2-3-1", 2.2, 45), 73, [], 7),
    mc("philadelphia_union", "فيلادلفيا يونيون", "Philadelphia Union", "PHI", "فيلادلفيا", "سوبارو بارك", 18500, "#1E3A8A", "#F5C451", "#93C5FD", 44, 76, mkC("co_phi", "برادلي كارنيل", "جنوب أفريقيا", 75, "هجومي", "4-4-2", 2.0, 42), 73, [], 6),
    mc("toronto_fc", "تورونتو إف سي", "Toronto FC", "TOR", "تورونتو", "BMO فيلد", 30000, "#DC2626", "#111827", "#FCA5A5", 52, 76, mkC("co_tor", "روبن فريزر", "أمريكا", 75, "متوازن", "3-5-2", 2.1, 44), 73, [
      ["لورينزو إنسيني", "FWD", 35, 79, 8, 120, "إيطاليا", "LW"],
      ["فيديريكو بيرنارديسكي", "FWD", 32, 79, 10, 110, "إيطاليا", "RW"],
    ], 6),
    mc("nashville_sc", "ناشفيل إس سي", "Nashville SC", "NSH", "ناشفيل", "جيوديس بارك", 30000, "#FACC15", "#1E3A8A", "#FEF08A", 42, 74, mkC("co_nsh", "بي جيه كالاغان", "أمريكا", 75, "دفاعي", "4-4-2", 1.9, 40), 72, [], 6),
    mc("fc_dallas", "إف سي دالاس", "FC Dallas", "DAL", "دالاس", "تويوتا ستاديوم", 20500, "#DC2626", "#1E3A8A", "#FCA5A5", 40, 74, mkC("co_dal", "إريك كويل", "أمريكا", 74, "مرتدات", "4-3-3", 1.8, 38), 72, [], 6),
    mc("chicago_fire", "شيكاغو فاير", "Chicago Fire", "CHI", "شيكاغو", "سولدجر فيلد", 61500, "#B91C1C", "#1E3A8A", "#FCA5A5", 45, 74, mkC("co_chi", "غريغ برهالتر", "أمريكا", 76, "استحواذ", "4-3-3", 2.2, 46), 72, [], 6),
  ];
}
