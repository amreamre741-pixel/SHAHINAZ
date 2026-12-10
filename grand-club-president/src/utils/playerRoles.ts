import type { Player, PlayerPosition, PlayerRole, TacticalFormation } from "../types/game";
import { isEn } from "../i18n";

export const ROLE_AR_LABELS: Record<PlayerRole, string> = {
  GK: "حارس مرمى",
  LB: "ظهير أيسر",
  CB: "قلب دفاع",
  RB: "ظهير أيمن",
  CDM: "محور دفاعي",
  CM: "وسط ملعب",
  CAM: "صانع ألعاب",
  LW: "جناح أيسر",
  CF: "رأس حربة",
  RW: "جناح أيمن",
};

export const ROLE_EN_LABELS: Record<PlayerRole, string> = {
  GK: "Goalkeeper",
  LB: "Left Back",
  CB: "Center Back",
  RB: "Right Back",
  CDM: "Defensive Mid",
  CM: "Central Mid",
  CAM: "Attacking Mid",
  LW: "Left Winger",
  CF: "Striker",
  RW: "Right Winger",
};

export function getRoleLabel(role: PlayerRole): string {
  return isEn() ? ROLE_EN_LABELS[role] || role : ROLE_AR_LABELS[role] || role;
}

export const ROLE_COLORS: Record<PlayerRole, string> = {
  GK: "#F59E0B",
  LB: "#38BDF8",
  CB: "#0EA5E9",
  RB: "#38BDF8",
  CDM: "#10B981",
  CM: "#34D399",
  CAM: "#A78BFA",
  LW: "#FB7185",
  CF: "#F43F5E",
  RW: "#FB7185",
};

// Curated exact real-world roles for famous football stars (Arabic names used in squads)
const REAL_PLAYER_ROLES: Record<string, PlayerRole> = {
  // Strikers (CF)
  "كيليان مبابي": "CF",
  "إيرلينغ هالاند": "CF",
  "هاري كين": "CF",
  "روبرت ليفاندوفسكي": "CF",
  "لاوتارو مارتينيز": "CF",
  "خوليان ألفاريز": "CF",
  "فيكتور أوسيمين": "CF",
  "ألكسندر إيزاك": "CF",
  "فيكتور غيوكيريس": "CF",
  "كريستيانو رونالدو": "CF",
  "عمر مرموش": "CF",
  "داروين نونيز": "CF",
  "دوشان فلاهوفيتش": "CF",
  "ماركوس تورام": "CF",
  "إندريك": "CF",
  "هوغو إيكيتيكي": "CF",
  "بنجامين سيسكو": "CF",
  "سيرهو غيراسي": "CF",
  "جوناثان ديفيد": "CF",
  "كاي هافيرتز": "CF",
  "غابرييل جيسوس": "CF",
  "أولي واتكينز": "CF",
  "ألكسندر سورلوث": "CF",
  "ماتيو ريتيغي": "CF",
  "أرتيم دوفبيك": "CF",
  "روميلو لوكاكو": "CF",
  "جواو بيدرو": "CF",
  "ليام ديلاب": "CF",
  "نيكولاس جاكسون": "CF",
  "راسموس هويلوند": "CF",
  "خافي بوادو": "CF",
  "كريم بنزيما": "CF",
  "ألكسندر ميتروفيتش": "CF",

  // Left Wingers (LW)
  "فينيسيوس جونيور": "LW",
  "رافينيا": "LW",
  "نيكو ويليامز": "LW",
  "رافاييل لياو": "LW",
  "خفيتشا كفاراتسخيليا": "LW",
  "برادلي باركولا": "LW",
  "لويس دياز": "LW",
  "كودي غاكبو": "LW",
  "غابرييل مارتينيلي": "LW",
  "ماركوس راشفورد": "LW",
  "سون هيونغ مين": "LW",
  "جيريمي دوكو": "LW",
  "أنتوني غوردون": "LW",
  "كينان يلديز": "LW",
  "أديمولا لوكمان": "LW",
  "نيمار": "LW",
  "سالم الدوسري": "LW",
  "جيمي غيتنز": "LW",
  "أليخاندرو غارناتشو": "LW",

  // Right Wingers (RW)
  "لامين يامال": "RW",
  "محمد صلاح": "RW",
  "ليونيل ميسي": "RW",
  "بوكايو ساكا": "RW",
  "عثمان ديمبيلي": "RW",
  "رودريغو": "RW",
  "مايكل أوليسيه": "RW",
  "فيل فودين": "RW",
  "ديزيري دوي": "RW",
  "إستيفاو": "RW",
  "إستيفاو ويليان": "RW",
  "بيدرو نيتو": "RW",
  "سافينيو": "RW",
  "تاكيفوسا كوبو": "RW",
  "إيناكي ويليامز": "RW",
  "بريان مبيومو": "RW",
  "مايسون غرينوود": "RW",
  "كريستيان بوليسيتش": "RW",
  "مالكوم": "RW",
  "رياض محرز": "RW",
  "كريم أديمي": "RW",
  "ليروي ساني": "RW",
  "إبراهيم دياز": "RW",

  // Attacking Midfielders (CAM)
  "جود بيلينغهام": "CAM",
  "جمال موسيالا": "CAM",
  "فلوريان فيرتز": "CAM",
  "كول بالمر": "CAM",
  "مارتن أوديجارد": "CAM",
  "برونو فيرنانديز": "CAM",
  "كيفن دي بروين": "CAM",
  "أردا غولر": "CAM",
  "داني أولمو": "CAM",
  "تشافي سيمونز": "CAM",
  "ريان شرقي": "CAM",
  "مورغان روجرز": "CAM",
  "إيبيريتشي إيزي": "CAM",
  "نيكو باز": "CAM",
  "جيمس ماديسون": "CAM",
  "أليكس باينا": "CAM",
  "باولو ديبالا": "CAM",
  "أنطوان غريزمان": "CAM",

  // Defensive Midfielders (CDM)
  "رودري": "CDM",
  "ديكلان رايس": "CDM",
  "مويسيس كايسيدو": "CDM",
  "أوريلين تشواميني": "CDM",
  "إدواردو كامافينغا": "CDM",
  "مارتن زوبيميندي": "CDM",
  "جوشوا كيميتش": "CDM",
  "ريان غرافينبيرش": "CDM",
  "برونو غيماريش": "CDM",
  "ساندرو تونالي": "CDM",
  "مانويل أوغارتي": "CDM",
  "هاكان تشالهان أوغلو": "CDM",
  "ستانيسلاف لوبوتكا": "CDM",
  "روبن نيفيز": "CDM",
  "نغولو كانتي": "CDM",
  "مارك كاسادو": "CDM",
  "أنجيلو ستيلر": "CDM",

  // Central Midfielders (CM)
  "بيدري": "CM",
  "بيدري غونزاليس": "CM",
  "Pedri González": "CM",
  "فيديريكو فالفيردي": "CM",
  "فيتينيا": "CM",
  "جواو نيفيز": "CM",
  "نيكولو باريلا": "CM",
  "أليكسيس ماك أليستر": "CM",
  "فرينكي دي يونغ": "CM",
  "إنزو فرنانديز": "CM",
  "غافي": "CM",
  "تيجاني ريندرز": "CM",
  "فابيان رويز": "CM",
  "دومينيك سوبوسلاي": "CM",
  "إلكاي غوندوغان": "CM",
  "برناردو سيلفا": "CM",
  "ماتيو كوفاسيتش": "CM",
  "وارن زائير إيمري": "CM",
  "سيرجي ميلينكوفيتش سافيتش": "CM",
  "لوكا مودريتش": "CM",
  "أدريان رابيو": "CM",
  "كوكي": "CM",
  "رودريغو دي بول": "CM",
  "سكوت مكتوميناي": "CM",

  // Left Backs (LB)
  "نونو مينديش": "LB",
  "ألفونسو ديفيز": "LB",
  "ثيو هيرنانديز": "LB",
  "يوشكو غفارديول": "LB",
  "أليخاندرو بالدي": "LB",
  "فيديريكو ديماركو": "LB",
  "مارك كوكوريا": "LB",
  "ألفارو كاريراس": "LB",
  "ميلوش كيركيز": "LB",
  "أليكس غريمالدو": "LB",
  "أندي روبرتسون": "LB",
  "ديستيني أودوجي": "LB",
  "ريكاردو كالافيوري": "LB",
  "مايلز لويس سكيلي": "LB",
  "ريان آيت نوري": "LB",
  "فيرلاند ميندي": "LB",
  "أنتوني روبنسون": "LB",

  // Right Backs (RB)
  "أشرف حكيمي": "RB",
  "ترينت ألكسندر أرنولد": "RB",
  "داني كارفاخال": "RB",
  "جول كوندي": "RB",
  "جيريمي فريمبونغ": "RB",
  "بيدرو بورو": "RB",
  "ريس جيمس": "RB",
  "دينزل دومفريس": "RB",
  "يورين تيمبر": "RB",
  "بن وايت": "RB",
  "كايل ووكر": "RB",
  "ريكو لويس": "RB",
  "جواو كانسيلو": "RB",
  "مالو غوستو": "RB",
  "تيتو ليفرامينتو": "RB",
  "ماركوس يورينتي": "RB",

  // Center Backs (CB)
  "فيرجيل فان دايك": "CB",
  "ويليام ساليبا": "CB",
  "غابرييل ماغالهايس": "CB",
  "أليساندرو باستوني": "CB",
  "أنطونيو روديغر": "CB",
  "إيدير ميليتاو": "CB",
  "روبن دياز": "CB",
  "رونالد أراوخو": "CB",
  "باو كوبارسي": "CB",
  "دين هاوسن": "CB",
  "ماركينيوس": "CB",
  "ويليان باتشو": "CB",
  "إبراهيما كوناتي": "CB",
  "دايوت أوباميكانو": "CB",
  "جوناثان تاه": "CB",
  "نيكو شلوتربيك": "CB",
  "ميكي فان دي فين": "CB",
  "كريستيان روميرو": "CB",
  "مارك غيهي": "CB",
  "ليفي كولويل": "CB",
  "ليني يورو": "CB",
  "كاليدو كوليبالي": "CB",
  "أليساندرو بونجورنو": "CB",
  "بريمر": "CB",
  "روبين لو نورماند": "CB",
  "خوسيه خيمينيز": "CB",
};

function hashName(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getExactRole(player: Pick<Player, "name" | "position" | "role">): PlayerRole {
  if (player.role) return player.role;
  const known = REAL_PLAYER_ROLES[player.name.trim()];
  if (known) return known;

  const h = hashName(player.name);
  if (player.position === "GK") return "GK";
  if (player.position === "DEF") {
    const r = h % 10;
    if (r < 5) return "CB";
    if (r < 7) return "LB";
    return "RB";
  }
  if (player.position === "MID") {
    const r = h % 10;
    if (r < 4) return "CM";
    if (r < 7) return "CDM";
    return "CAM";
  }
  // FWD
  const r = h % 10;
  if (r < 4) return "CF";
  if (r < 7) return "LW";
  return "RW";
}

export function getFormationRowRoles(formation: TacticalFormation): {
  FWD: PlayerRole[];
  MID: PlayerRole[];
  DEF: PlayerRole[];
  GK: PlayerRole[];
} {
  switch (formation) {
    case "4-2-3-1":
      return {
        FWD: ["CF"],
        MID: ["LW", "CDM", "CAM", "CDM", "RW"],
        DEF: ["LB", "CB", "CB", "RB"],
        GK: ["GK"],
      };
    case "3-5-2":
      return {
        FWD: ["CF", "CF"],
        MID: ["LW", "CM", "CAM", "CM", "RW"],
        DEF: ["CB", "CB", "CB"],
        GK: ["GK"],
      };
    case "4-4-2":
      return {
        FWD: ["CF", "CF"],
        MID: ["LW", "CM", "CM", "RW"],
        DEF: ["LB", "CB", "CB", "RB"],
        GK: ["GK"],
      };
    case "5-3-2":
      return {
        FWD: ["CF", "CF"],
        MID: ["CM", "CDM", "CM"],
        DEF: ["LB", "CB", "CB", "CB", "RB"],
        GK: ["GK"],
      };
    case "4-3-3":
    default:
      return {
        FWD: ["LW", "CF", "RW"],
        MID: ["CM", "CDM", "CM"],
        DEF: ["LB", "CB", "CB", "RB"],
        GK: ["GK"],
      };
  }
}

export function sortRowForFormation(players: Player[], expectedRoles: PlayerRole[]): { player: Player; slotRole: PlayerRole }[] {
  const remaining = [...players];
  const assigned: ({ player: Player; slotRole: PlayerRole } | null)[] = expectedRoles.map(() => null);

  // Pass 1: exact role match
  for (let i = 0; i < expectedRoles.length; i++) {
    const idx = remaining.findIndex((p) => getExactRole(p) === expectedRoles[i]);
    if (idx !== -1) {
      assigned[i] = { player: remaining.splice(idx, 1)[0], slotRole: expectedRoles[i] };
    }
  }
  // Pass 2: fill any open slot with remaining players
  const result: { player: Player; slotRole: PlayerRole }[] = [];
  for (let i = 0; i < expectedRoles.length; i++) {
    if (assigned[i]) {
      result.push(assigned[i]!);
    } else if (remaining.length > 0) {
      result.push({ player: remaining.shift()!, slotRole: expectedRoles[i] });
    }
  }
  // Any overflow players
  for (const extra of remaining) {
    result.push({ player: extra, slotRole: getExactRole(extra) });
  }
  return result;
}
