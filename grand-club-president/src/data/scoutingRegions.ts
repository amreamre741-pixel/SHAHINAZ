import type { PlayerPosition, PlayerRole, ScoutRegionId, YouthProspect } from "../types/game";

export interface ScoutRegionMeta {
  id: ScoutRegionId;
  nameAr: string;
  nationalityAr: string;
  flag: string;
  costM: number;
  days: number;
  specialtyAr: string;
  specialtyPos: PlayerPosition;
  firstNames: string[];
  lastNames: string[];
}

export const SCOUT_REGIONS: ScoutRegionMeta[] = [
  {
    id: "brazil",
    nameAr: "البرازيل",
    nationalityAr: "البرازيل",
    flag: "🇧🇷",
    costM: 3.5,
    days: 12,
    specialtyAr: "مهارات وهجوم",
    specialtyPos: "FWD",
    firstNames: ["إستيفاو", "كايو", "ماتيوس", "غابرييل", "لوكاس", "بيدرو", "فيلبي", "تياغو", "رايان", "فيتور"],
    lastNames: ["سيلفا", "سانتوس", "أوليفيرا", "كوستا", "جونيور", "مينديز", "روشا", "ألفيس", "بيريرا", "فييرا"],
  },
  {
    id: "argentina",
    nameAr: "الأرجنتين",
    nationalityAr: "الأرجنتين",
    flag: "🇦🇷",
    costM: 3.2,
    days: 12,
    specialtyAr: "صناع ألعاب",
    specialtyPos: "MID",
    firstNames: ["فرانكو", "تياغو", "فالنتين", "ماتياس", "جوليان", "إنزو", "نيكولاس", "أليخاندرو", "إزيكيل", "سانتياغو"],
    lastNames: ["روميرو", "ألفاريز", "فرنانديز", "غارناتشو", "مولينا", "دياز", "غوميز", "أكوستا", "مارتينيز", "لوسيلسو"],
  },
  {
    id: "spain",
    nameAr: "إسبانيا",
    nationalityAr: "إسبانيا",
    flag: "🇪🇸",
    costM: 2.8,
    days: 9,
    specialtyAr: "تيكي تاكا ووسط",
    specialtyPos: "MID",
    firstNames: ["باو", "مارك", "أليكس", "بابلو", "داني", "هوغو", "إيكر", "ألفارو", "دييغو", "أدريان"],
    lastNames: ["غارسيا", "توريس", "لوبيز", "نافارو", "مارتين", "غونزاليس", "رويز", "سيرانو", "أورتيغا", "مورينو"],
  },
  {
    id: "france",
    nameAr: "فرنسا",
    nationalityAr: "فرنسا",
    flag: "🇫🇷",
    costM: 3.0,
    days: 9,
    specialtyAr: "سرعة ودفاع",
    specialtyPos: "DEF",
    firstNames: ["كيليان", "إنزو", "ثيو", "لوكاس", "رايان", "ماتيس", "إبراهيما", "سفيان", "وارن", "نوح"],
    lastNames: ["ديمبيلي", "تراوري", "كامارا", "ديالو", "فوفانا", "لوران", "مورو", "سيسوكو", "كوليبالي", "كوناتي"],
  },
  {
    id: "morocco",
    nameAr: "المغرب",
    nationalityAr: "المغرب",
    flag: "🇲🇦",
    costM: 2.0,
    days: 8,
    specialtyAr: "أجنحة وأظهرة",
    specialtyPos: "DEF",
    firstNames: ["أشرف", "إلياس", "بلال", "يوسف", "آدم", "أمين", "ريان", "إسماعيل", "سفيان", "ياسين"],
    lastNames: ["بن صغير", "الخنوس", "العربي", "الإدريسي", "الناصيري", "الحسني", "المرابط", "بونو", "الزازولي", "أكرد"],
  },
  {
    id: "egypt",
    nameAr: "مصر",
    nationalityAr: "مصر",
    flag: "🇪🇬",
    costM: 1.8,
    days: 8,
    specialtyAr: "أجنحة وهدافون",
    specialtyPos: "FWD",
    firstNames: ["عمر", "أحمد", "مصطفى", "يوسف", "كريم", "زياد", "طارق", "حسام", "محمود", "آدم"],
    lastNames: ["صلاح", "مرموش", "الشناوي", "فتوح", "إمام", "عاشور", "عبدالمنعم", "حجازي", "تريزيجيه", "زكي"],
  },
  {
    id: "germany",
    nameAr: "ألمانيا",
    nationalityAr: "ألمانيا",
    flag: "🇩🇪",
    costM: 2.6,
    days: 9,
    specialtyAr: "حراس وتنظيم",
    specialtyPos: "GK",
    firstNames: ["فلوريان", "جمال", "ماكس", "تيم", "ليون", "فيليكس", "جوناس", "لوكاس", "نيكو", "باول"],
    lastNames: ["مولر", "فيبر", "شنايدر", "فاغنر", "بيكر", "هوفمان", "كوخ", "باير", "براندت", "شولتز"],
  },
  {
    id: "england",
    nameAr: "إنجلترا",
    nationalityAr: "إنجلترا",
    flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿",
    costM: 3.0,
    days: 10,
    specialtyAr: "وسط وهجوم",
    specialtyPos: "MID",
    firstNames: ["جود", "كول", "فيل", "كوبي", "مايلز", "جاك", "أوليفر", "ليام", "هاري", "إيثان"],
    lastNames: ["بيلينغهام", "بالمر", "رايس", "واتكينز", "غوردون", "تايلور", "ووكر", "كلارك", "براون", "هول"],
  },
  {
    id: "japan",
    nameAr: "اليابان",
    nationalityAr: "اليابان",
    flag: "🇯🇵",
    costM: 1.6,
    days: 10,
    specialtyAr: "انضباط ومهارة",
    specialtyPos: "MID",
    firstNames: ["تاكيفوسا", "كاورو", "دايتشي", "كوجي", "يوتو", "رين", "هاروتو", "سورا", "تاكوما", "شوتا"],
    lastNames: ["كوبو", "ميتوما", "كامادا", "تاناكا", "إيتو", "ساتو", "سوزوكي", "تاكاهاشي", "ناكامورا", "ياماموتو"],
  },
];

export function getScoutRegion(id: ScoutRegionId): ScoutRegionMeta {
  return SCOUT_REGIONS.find((r) => r.id === id) || SCOUT_REGIONS[0];
}

export function getMaxScoutSlots(youthFacilityLevel: number): number {
  if (youthFacilityLevel >= 7) return 3;
  if (youthFacilityLevel >= 4) return 2;
  return 1;
}

function roleToPosition(role: PlayerRole): PlayerPosition {
  if (role === "GK") return "GK";
  if (role === "LB" || role === "CB" || role === "RB") return "DEF";
  if (role === "CDM" || role === "CM" || role === "CAM") return "MID";
  return "FWD";
}

export function generateYouthProspect(
  regionId: ScoutRegionId,
  youthFacilityLevel: number,
  currentDay: number,
  salt = 0,
  targetRole?: PlayerRole,
  existingMythicTraits?: Set<string>
): YouthProspect {
  const region = getScoutRegion(regionId);
  const fn = region.firstNames[Math.floor(Math.random() * region.firstNames.length)];
  const ln = region.lastNames[Math.floor(Math.random() * region.lastNames.length)];

  const posPool: PlayerPosition[] = ["GK", "DEF", "MID", "FWD", region.specialtyPos, region.specialtyPos];
  const position = targetRole
    ? roleToPosition(targetRole)
    : posPool[Math.floor(Math.random() * posPool.length)];
  const age = 16 + Math.floor(Math.random() * 3); // 16..18

  // Higher Youth Academy facility = much better OVR & Wonderkid potential!
  const lvlBonus = Math.min(10, Math.max(1, youthFacilityLevel));
  const isWonderkid = Math.random() < 0.16 + lvlBonus * 0.032; // up to ~48% at Lv 10

  // Truly Rare Generational Phenomenon (~0.9% to ~2.2% at Lv 10), strictly locked by exact role across all 7 Mythic Legends!
  let mythicTrait: YouthProspect["mythicTrait"] = undefined;
  let assignedRole: PlayerRole | undefined = targetRole;
  if (Math.random() < 0.008 + lvlBonus * 0.0014) {
    let candidates: NonNullable<YouthProspect["mythicTrait"]>[] = [];
    if (position === "FWD") {
      candidates = ["goat_pulga", "goat_cr7"];
    } else if (position === "MID") {
      if (targetRole === "CDM") candidates = ["goat_vieira"];
      else if (targetRole === "CM" || targetRole === "CAM") candidates = ["goat_maestro"];
      else candidates = ["goat_maestro", "goat_vieira"];
    } else if (position === "DEF") {
      if (targetRole === "LB" || targetRole === "RB") candidates = ["goat_carlos"];
      else if (targetRole === "CB") candidates = ["goat_maldini"];
      else candidates = ["goat_maldini", "goat_carlos"];
    } else if (position === "GK") {
      candidates = ["goat_buffon"];
    }
    const available = existingMythicTraits
      ? candidates.filter((t) => !existingMythicTraits.has(t))
      : candidates;
    if (available.length > 0) {
      mythicTrait = available[Math.floor(Math.random() * available.length)];
      if (!assignedRole) {
        if (mythicTrait === "goat_vieira") assignedRole = "CDM";
        else if (mythicTrait === "goat_maldini") assignedRole = "CB";
        else if (mythicTrait === "goat_carlos") assignedRole = Math.random() < 0.5 ? "LB" : "RB";
        else if (mythicTrait === "goat_buffon") assignedRole = "GK";
      }
    }
  }

  const ovr = Math.min(
    mythicTrait ? 83 : 79,
    Math.max(
      63,
      62 + Math.floor(lvlBonus * 0.95) + Math.floor(Math.random() * 6) + (isWonderkid ? 3 : 0) + (mythicTrait ? 4 : 0)
    )
  );
  const potential = mythicTrait
    ? 96 + Math.floor(Math.random() * 4) // 96..99 GOAT ceiling!
    : Math.min(
        95,
        Math.max(
          ovr + 8,
          (isWonderkid ? 87 : 78) + Math.floor(lvlBonus * 0.55) + Math.floor(Math.random() * 5)
        )
      );

  let trait: YouthProspect["trait"] = "playmaker";
  if (potential >= 90) trait = "wonderkid";
  else if (position === "FWD") trait = Math.random() < 0.55 ? "clinical" : "speedster";
  else if (position === "DEF" || position === "GK") trait = "wall";
  else trait = Math.random() < 0.6 ? "playmaker" : "speedster";

  // Realistic unproven youth value (€0.6M - €5.5M, or up to €8.5M for a generational GOAT phenomenon)
  const valueM = Math.max(
    0.6,
    Math.min(
      mythicTrait ? 8.5 : 5.5,
      Math.round(((ovr - 60) * 0.14 + (potential - 78) * 0.12 + (isWonderkid ? 1.0 : 0) + (mythicTrait ? 2.5 : 0)) * 10) / 10
    )
  );
  const wageK = Math.max(8, Math.round(8 + (ovr - 62) * 1.4));

  return {
    id: `yp_${regionId}_${currentDay}_${salt}_${Math.floor(Math.random() * 9999)}`,
    name: `${fn} ${ln}`,
    position,
    ...(assignedRole ? { role: assignedRole } : {}),
    age,
    ovr,
    potential,
    nationality: region.nationalityAr,
    flag: region.flag,
    region: regionId,
    valueM,
    wageK,
    trait,
    ...(mythicTrait ? { mythicTrait } : {}),
    discoveredDay: currentDay,
  };
}

export function generateInitialYouthAcademy(youthFacilityLevel: number): YouthProspect[] {
  const starterRegions: ScoutRegionId[] = ["spain", "brazil", "morocco"];
  const r1 = starterRegions[Math.floor(Math.random() * starterRegions.length)];
  const r2 = starterRegions[(starterRegions.indexOf(r1) + 1) % starterRegions.length];
  return [
    generateYouthProspect(r1, youthFacilityLevel, 1, 1),
    generateYouthProspect(r2, youthFacilityLevel, 1, 2),
  ];
}
