export type BossCategory = "major" | "sea" | "small";
export type BossScheduleType = "fixed_minutes" | "daily_eu" | "respawn" | "summon";

export interface BossDefinition {
  id: string;
  nameAr: string;
  nameEn: string;
  category: BossCategory;
  isSea?: boolean;
  level: string;
  hp: string;
  mapId: string;
  mapAr: string;
  mapEn: string;
  coords: string;
  coordsNoteAr: string;
  coordsNoteEn: string;
  x: number;
  y: number;
  scheduleType: BossScheduleType;
  minutes?: number[];
  euHours?: { h: number; m: number }[];
  euDaysOfWeek?: number[]; // 0=Sun..6=Sat in EU Server Time
  euActiveHours?: { start: number; end: number }; // Active EU hours [start, end)
  respawnMinutes?: number;
  scheduleLabelAr?: string;
  scheduleLabelEn?: string;
  dropsAr: string;
  dropsEn: string;
  source: string;
}

export const DEFAULT_EU_SERVERS: string[] = [
  "Talent_EU",
  "Voyage_EU",
  "Global_EU",
  "StarlitVoyage",
  "FatalBlow_EU",
  "Emerald_EU",
  "Crystal_EU",
  "Neptune_EU",
  "Dark_EU",
];

export const MAP_NAMES_AR: Record<string, string> = {
  "Immortal Land": "الأرض الخالدة",
  "Evil Labyrinth": "المتاهة",
  "Bloodshed Sea": "بحر الدماء",
  "Frozen Grotto": "الكهف المتجمد",
  "Demon Cave": "كهف الشيطان",
  "Black Burrow": "الجحر الأسود",
  "House Territory": "أرض المنزل",
  "Sea of Pride": "بحر الافتخار",
  "Sea of Death": "بحر الموت",
  "Blood Mine": "منجم الدم",
  "Wind Plain": "سهل الرياح (التوأم)",
  "Maple Forest": "غابة القيقب (العنقاء)",
  "Love Canyon": "وادي الحب (القردة)",
  "Desert": "مدينة الصحراء",
  "Bird Island": "جزيرة الطيور",
  "Mystic Cave": "القلعة الغامضة",
};

/**
 * All 35 official bosses & timed events verified directly from co.99.com & qahr.99.com
 */
export const OFFICIAL_BOSSES: BossDefinition[] = [
  // ==================== IMMORTAL LAND / DEITY LAND (الأرض الخالدة — 5 زعماء رسميين) ====================
  {
    id: "immortal_queen_of_evil",
    nameAr: "👑 ملكة الشر (أقوى زعيمة بالأرض الخالدة)",
    nameEn: "Queen of Evil (Deity Land)",
    category: "major",
    isSea: true,
    level: "140+",
    hp: "385M HP",
    mapId: "Immortal Land",
    mapAr: "مركز الأرض الخالدة",
    mapEn: "Center Deity Land",
    coords: "عشوائي — مركز الأرض",
    coordsNoteAr:
      "مؤكد من جاسر (الفجوة الكبرى 66, 135): تظهر عشوائياً في مركز الأرض الخالدة مرتين يومياً الساعة 19:10 و 21:10 بتوقيت السيرفر (= 20:10 و 22:10 بتوقيت الجزائر شتاءً).",
    coordsNoteEn:
      "Confirmed from NPC Jaser (Grand Rift 66, 135): Spawns randomly in Center Deity Land twice daily at 19:10 & 21:10 EU Time (20:10 & 22:10 Algeria winter).",
    x: 163,
    y: 415,
    scheduleType: "daily_eu",
    euHours: [
      { h: 19, m: 10 },
      { h: 21, m: 10 },
    ],
    scheduleLabelAr: "👑 يومياً 19:10 و 21:10 بتوقيت السيرفر",
    scheduleLabelEn: "👑 Daily 19:10 & 21:10 EU Server Time",
    dropsAr: "Super Soul Essence، مفاتيح الصناديق الأسطورية، أرواح تنين P7، كرات تنين",
    dropsEn: "Super Soul Essence, Legendary Chest Keys, P7 Dragon Souls, Dragon Balls",
    source: "co.99.com/guide/quest/deity_land.shtml",
  },
  {
    id: "immortal_angry_dragon",
    nameAr: "التنين الغاضب (الأرض الخالدة)",
    nameEn: "Dragon Wraith / Fury Dragon (Deity Land)",
    category: "major",
    isSea: true,
    level: "135+",
    hp: "189M HP",
    mapId: "Immortal Land",
    mapAr: "أعلى يسار الأرض الخالدة",
    mapEn: "Top-Left Deity Land",
    coords: "204, 138",
    coordsNoteAr:
      "مؤكد من إعلان سيرفر Talent_EU + جاسر: يظهر في الدقيقة :05 من كل ساعة بالأرض الخالدة عند (204, 138) أو (163, 415). الدخول عبر جاسر.",
    coordsNoteEn:
      "Confirmed live on Talent_EU & NPC Jaser: Spawns at :05 every hour in Deity Land at (204, 138) or (163, 415). Enter via Jaser.",
    x: 204,
    y: 138,
    scheduleType: "fixed_minutes",
    minutes: [5],
    dropsAr: "Elite/Super Soul Essence، مفاتيح صناديق، أرواح تنين، كرات تنين",
    dropsEn: "Elite/Super Soul Essence, Chest Keys, Dragon Souls, Dragon Balls",
    source: "Talent_EU Live + co.99.com + جاسر",
  },
  {
    id: "immortal_thrilling_spook",
    nameAr: "الشبح المرعب (الأرض الخالدة)",
    nameEn: "Chilling Spook (Deity Land)",
    category: "major",
    isSea: true,
    level: "135+",
    hp: "240M HP",
    mapId: "Immortal Land",
    mapAr: "أسفل يمين الأرض الخالدة",
    mapEn: "Bottom-Right Deity Land",
    coords: "1020, 698",
    coordsNoteAr:
      "موثق من NPC جاسر في Talent_EU: يظهر في أسفل يمين الأرض الخالدة عند (1020, 698) في الدقيقة :30 من كل ساعة كل يوم!",
    coordsNoteEn:
      "Verified from NPC Jaser on Talent_EU: Spawns Bottom-Right Deity Land (1020, 698) at :30 every hour daily!",
    x: 880,
    y: 698,
    scheduleType: "fixed_minutes",
    minutes: [30],
    dropsAr: "مفاتيح صناديق، أرواح تنين، كرات تنين (Dragon Balls)، جوائز نادرة",
    dropsEn: "Chest Keys, Dragon Souls, Dragon Balls, Rare Drops",
    source: "co.99.com/guide/quest/deity_land.shtml + جاسر",
  },
  {
    id: "immortal_nether_tyrant",
    nameAr: "طاغية العالم السفلي (الأرض الخالدة)",
    nameEn: "Nether Tyrant (Deity Land)",
    category: "major",
    isSea: true,
    level: "140+",
    hp: "320M HP",
    mapId: "Immortal Land",
    mapAr: "مركز الأرض الخالدة",
    mapEn: "Center Deity Land",
    coords: "257, 136",
    coordsNoteAr:
      "موثق من NPC جاسر + co.99.com: يظهر مرة واحدة كل ساعة في الدقيقة :45 فقط عند مركز الأرض الخالدة (257, 136)!",
    coordsNoteEn:
      "Verified from NPC Jaser & co.99.com: Spawns ONCE every hour at :45 only in Center Deity Land (257, 136)!",
    x: 257,
    y: 136,
    scheduleType: "fixed_minutes",
    minutes: [45],
    dropsAr: "Savage Bones، أرواح تنين P7، مفاتيح صناديق أسطورية، كرات تنين",
    dropsEn: "Savage Bones, P7 Dragon Souls, Legendary Chest Keys, Dragon Balls",
    source: "co.99.com/guide/quest/deity_land.shtml + جاسر",
  },
  {
    id: "immortal_bloody_banshee",
    nameAr: "الشؤم الدموي (الأرض الخالدة)",
    nameEn: "Bloody Banshee (Deity Land)",
    category: "major",
    isSea: true,
    level: "135+",
    hp: "240M HP",
    mapId: "Immortal Land",
    mapAr: "أعلى يمين الأرض الخالدة",
    mapEn: "Top-Right Deity Land",
    coords: "484, 176",
    coordsNoteAr:
      "موثق من NPC جاسر في Talent_EU: تظهر في أعلى يمين الأرض الخالدة عند (484, 176) في الدقيقة :57 من كل ساعة كل يوم!",
    coordsNoteEn:
      "Verified from NPC Jaser on Talent_EU: Spawns Top-Right Deity Land (484, 176) at :57 every hour daily!",
    x: 484,
    y: 176,
    scheduleType: "fixed_minutes",
    minutes: [57],
    dropsAr: "Elite/Super Soul Essence، مفاتيح صناديق، أرواح تنين، كرات تنين",
    dropsEn: "Elite/Super Soul Essence, Chest Keys, Dragon Souls, Dragon Balls",
    source: "co.99.com/guide/quest/deity_land.shtml + جاسر",
  },

  // ==================== MAJOR WORLD BOSSES ====================
  {
    id: "evil_labyrinth_boss",
    nameAr: "الزعيم الشرير (المتاهة — طابق 2 و 4)",
    nameEn: "Evil Boss (Evil Labyrinth 2F & 4F)",
    category: "major",
    level: "110+",
    hp: "World Boss",
    mapId: "Evil Labyrinth",
    mapAr: "المتاهة — طابق 2 و 4",
    mapEn: "Evil Labyrinth (2F & 4F)",
    coords: "422, 402",
    coordsNoteAr:
      "موثق من NPC سايمون في سهل الريح (422, 402): يظهر الزعيم الشرير بمكان عشوائي بالطابق 2 و 4 في المتاهة كل 4 ساعات، ويصل إشعار بث بموقعه فور ظهوره. اضغط «سجّل القتل» ليبدأ العد التنازلي للـ 4 ساعات.",
    coordsNoteEn:
      "Confirmed from NPC Simon in Wind Plain (422, 402): Spawns at a random location on Labyrinth 2F & 4F every 4 hours with a server broadcast. Tap 'Log Kill' to start the 4-hour timer.",
    x: 422,
    y: 402,
    scheduleType: "respawn",
    respawnMinutes: 240,
    dropsAr: "ألماس، صناديق داكنة، لؤلؤ روح، وفرصة للحصول على روح تنين م7 (P7)",
    dropsEn: "Diamonds, Dark Chests, Soul Pearls, chance for P7 Dragon Soul",
    source: "Talent_EU NPC سايمون + co.99.com/guide/quests/labyrinth.shtml",
  },
  {
    id: "nemesis_tyrant",
    nameAr: "الطاغية نيميسيس (زعيم البحر)",
    nameEn: "Nemesis Tyrant",
    category: "major",
    isSea: true,
    level: "140+",
    hp: "World Boss",
    mapId: "Bloodshed Sea",
    mapAr: "بحر الدماء",
    mapEn: "Bloodshed Sea",
    coords: "66, 87",
    coordsNoteAr:
      "1) من سهل الريح (المدينة التوأم) اذهب إلى (397, 365) وكلم GaleShallow Teleport (أو من الصحراء 467, 633) لدخول Gale Shallow (ولادة 2+). 2) داخل Gale Shallow كلم Shark Soldier عند (66, 87) لدخول بحر الدماء. يظهر كل ساعة (:15 و :45) والصناديق الذهبية لإحداثياته (:10 و :40).",
    coordsNoteEn:
      "1) From Twin City (397, 365) talk to GaleShallow Teleport (or Desert 467, 633) to enter Gale Shallow (2nd RB+). 2) Talk to Shark Soldier at (66, 87) to enter Bloodshed Sea. Spawns :15 & :45 hourly; Gold Boxes at :10 & :40.",
    x: 660,
    y: 520,
    scheduleType: "fixed_minutes",
    minutes: [15, 45],
    dropsAr: "Savage Bones، أرواح تنين P7 الأسطورية، مواد صقل مقدسة، إكسسوارات سلاح نادرة",
    dropsEn: "Savage Bones, P7 Dragon Souls, Sacred Refinery Packs, Rare Weapon Accessories",
    source: "co.99.com/guide/monsters/nemesis_tyrant.shtml",
  },
  {
    id: "snow_banshee",
    nameAr: "ساحرة الثلج (شؤم الثلوج)",
    nameEn: "Snow Banshee",
    category: "major",
    level: "130+",
    hp: "World Boss",
    mapId: "Frozen Grotto",
    mapAr: "الكهف المتجمد — طابق 2",
    mapEn: "Frozen Grotto Floor 2",
    coords: "341, 362",
    coordsNoteAr:
      "موثق من co.99.com: تظهر في الكهف المتجمد طابق 2 عند (341, 362) وتتجدد رسمياً كل 30 دقيقة (نصف ساعة). وفي سيرفرات Origin تُستدعى عبر Alcoholist (674, 342).",
    coordsNoteEn:
      "Verified from co.99.com: Spawns in Frozen Grotto 2 (341, 362) and refreshes every 30 minutes (half hour). On Origin servers summoned via Alcoholist (674, 342).",
    x: 341,
    y: 362,
    scheduleType: "respawn",
    respawnMinutes: 30,
    dropsAr: "100 Study Points، أرواح تنين، كرات تنين (Dragon Balls)، صناديق CPs",
    dropsEn: "100 Study Points, Dragon Souls, Dragon Balls, CP Boxes",
    source: "co.99.com/guide/monsters/snow_banshee.shtml",
  },
  {
    id: "snow_banshee_soul",
    nameAr: "روح ساحرة الثلج",
    nameEn: "Snow Banshee Soul",
    category: "major",
    level: "130+",
    hp: "Boss Soul",
    mapId: "Demon Cave",
    mapAr: "كهف الشيطان",
    mapEn: "Demon Cave",
    coords: "437, 325",
    coordsNoteAr:
      "سلّم Health Wine إلى Alcoholist في القلعة الغامضة (674, 340) ثم استدعِها من Demon Sealer في (430, 330). التهدئة الرسمية: 30 دقيقة.",
    coordsNoteEn:
      "Give Health Wine to Alcoholist (Mystic Castle 674, 340), then summon at Demon Sealer (430, 330). Official cooldown: 30 min.",
    x: 437,
    y: 325,
    scheduleType: "respawn",
    respawnMinutes: 30,
    dropsAr: "Dragon Ball، أرواح تنين P6 (Saint Necklace/Ring/Boots)، 150 Study Points",
    dropsEn: "Dragon Ball, P6 Dragon Soul (Saint Necklace/Ring/Boots), 150 Study Points",
    source: "co.99.com/guide/quests/demon_sealer.shtml",
  },
  {
    id: "terato_dragon",
    nameAr: "التنين الشيطاني (تراتو)",
    nameEn: "Terato Dragon",
    category: "major",
    level: "135+",
    hp: "World Boss",
    mapId: "Frozen Grotto",
    mapAr: "الكهف المتجمد — طابق 6",
    mapEn: "Frozen Grotto Floor 6",
    coords: "340, 335",
    coordsNoteAr:
      "موثق من qahr.99.com و co.99.com: متاح طوال اليوم بالاستدعاء فقط! اجمع الحبوب الـ 7 عند حارس الكهف ط6 (477, 759) لصنع «حبة التنين (Dragon Pill)» واستخدمها عند (340, 335) لإيقاظه (أو عبر Realm Minion بالمدينة التوأم 567, 790).",
    coordsNoteEn:
      "Verified from co.99.com: Available All Day via summon only! Craft a Dragon Pill at F6 Guardian (477, 759) and use it at (340, 335) to awaken Terato Dragon (or via Realm Minion at Twin City 567, 790).",
    x: 340,
    y: 335,
    scheduleType: "summon",
    scheduleLabelAr: "🔮 استدعاء بحبة التنين (طوال اليوم)",
    scheduleLabelEn: "🔮 Summon with Dragon Pill (All Day)",
    dropsAr: "50 Study Points، أرواح تنين، باقات صقل فاخرة، إكسسوارات عتاد",
    dropsEn: "50 Study Points, Dragon Souls, Superior Refinery Packs, Equipment Accessories",
    source: "co.99.com/guide/quests/10expansion/terato_dragon.shtml",
  },
  {
    id: "thrilling_spook",
    nameAr: "الشبح المرعب",
    nameEn: "Thrilling Spook",
    category: "major",
    level: "130+",
    hp: "World Boss",
    mapId: "Black Burrow",
    mapAr: "الجحر الأسود",
    mapEn: "Black Burrow",
    coords: "423, 397",
    coordsNoteAr:
      "تحدث مع «سيد السماء» في سهل الريح عند (423, 397) بجانب يعقوب ومدير المهام اليومية، ثم ادخل الجحر الأسود وكلم Earth Master في (36, 22). يتجدد يومياً 00:00 بتوقيت السيرفر (= 01:00 الجزائر شتاءً).",
    coordsNoteEn:
      "Talk to Heavenly Master in Wind Plain / Twin City (423, 397) next to Yakub, then enter Black Burrow & talk to Earth Master (36, 22). Resets daily at 00:00 EU Time.",
    x: 423,
    y: 397,
    scheduleType: "daily_eu",
    euHours: [{ h: 0, m: 0 }],
    scheduleLabelAr: "🔄 تجديد المحاولة اليومية 00:00 EU",
    scheduleLabelEn: "🔄 Daily Reset at 00:00 EU Time",
    dropsAr: "أرواح تنين P3–P4، إكسسوارات أسلحة، 50 Study Points + Exorcism Token",
    dropsEn: "P3–P4 Dragon Souls, Weapon Accessories, 50 Study Points + Exorcism Token",
    source: "Talent_EU Live + co.99.com/guide/monsters/thrilling_spook.shtml",
  },
  {
    id: "sword_master",
    nameAr: "سيد السيوف",
    nameEn: "Sword Master",
    category: "major",
    level: "130+",
    hp: "World Boss",
    mapId: "House Territory",
    mapAr: "أرض المنزل / النقابة",
    mapEn: "House Territory",
    coords: "أرض المنزل",
    coordsNoteAr:
      "يُستدعى داخل أرضك (أرض المنزل) باستخدام 1 Sword Soul مرة واحدة يومياً. يتجدد يومياً 00:00 بتوقيت السيرفر (= 01:00 الجزائر شتاءً).",
    coordsNoteEn:
      "Summoned inside your House Territory with 1 Sword Soul (once daily). Resets daily at 00:00 EU Server Time.",
    x: 500,
    y: 450,
    scheduleType: "daily_eu",
    euHours: [{ h: 0, m: 0 }],
    scheduleLabelAr: "🔄 تجديد المحاولة اليومية 00:00 EU",
    scheduleLabelEn: "🔄 Daily Reset at 00:00 EU Time",
    dropsAr: "أرواح تنين P1–P3، كرات تنين، جوائز نادرة",
    dropsEn: "P1–P3 Dragon Souls, Dragon Balls, Rare Treasures",
    source: "co.99.com/guide/quests/boss_hunt.shtml",
  },

  // ==================== SEA & TIMED EVENT BOSSES ====================
  {
    id: "blue_octopus",
    nameAr: "الأخطبوط الذهبي والفضي (كنز قاع البحر / قبو الهاوية)",
    nameEn: "Golden & Silver Octopus (Treasure in the Blue / Abyss Vault)",
    category: "sea",
    isSea: true,
    level: "80+",
    hp: "Sea Event",
    mapId: "Sea of Pride",
    mapAr: "بحر الافتخار / قبو الهاوية",
    mapEn: "Sea of Pride / Abyss Vault",
    coords: "423, 397",
    coordsNoteAr:
      "موثق من co.99.com و qahr.99.com: يفتح من الإثنين إلى السبت فقط (مغلق يوم الأحد) فترتين: 12:30–13:30 و 20:30–21:30 بتوقيت السيرفر. في الموبايل كلم «يعقوب <قبو الهاوية>» بسهل الريح (423, 397) أو «مغامر البحار» (463, 367).",
    coordsNoteEn:
      "Verified from co.99.com: Open Monday–Saturday ONLY (Closed Sunday) at 12:30–13:30 & 20:30–21:30 EU Time. On Mobile talk to Yakub <Abyss Vault> (423, 397) or Sea Adventurer (463, 367).",
    x: 423,
    y: 397,
    scheduleType: "daily_eu",
    euHours: [
      { h: 12, m: 30 },
      { h: 20, m: 30 },
    ],
    euDaysOfWeek: [1, 2, 3, 4, 5, 6], // Mon–Sat ONLY (closed Sunday)
    scheduleLabelAr: "📅 الإثنين–السبت 12:30 و 20:30 EU (مغلق الأحد)",
    scheduleLabelEn: "📅 Mon–Sat 12:30 & 20:30 EU (Closed Sun)",
    dropsAr: "عملات ذهبية وفضية، بطاقة روح تنين، بطاقة صقل، نيازك، تميمة توبة",
    dropsEn: "Gold/Silver Coins, Dragon Soul Pack, Refinery Pack, Meteors, Penitence Amulet",
    source: "co.99.com/guide/quests/2012/blue_treasure.shtml",
  },
  {
    id: "sea_of_death_wraith",
    nameAr: "وحوش بحر الموت (Wraith Lord & Ocean Ghost)",
    nameEn: "Sea of Death Monsters (Wraith Lord & Demon Ghost)",
    category: "sea",
    isSea: true,
    level: "133–137",
    hp: "65,535",
    mapId: "Sea of Death",
    mapAr: "بحر الموت",
    mapEn: "Sea of Death",
    coords: "127, 42",
    coordsNoteAr:
      "موثق من co.99.com: وحوش خريطة بحر الموت تظهر باستمرار بدون مؤقت ساعة — Wraith Lord (127, 42) · Ocean Ghost (372, 253) · Demon Ghost (43, 115).",
    coordsNoteEn:
      "Verified from co.99.com: Regular Sea of Death map monsters (continuous spawn, no fixed boss timer) — Wraith Lord (127, 42) · Ocean Ghost (372, 253) · Demon Ghost (43, 115).",
    x: 127,
    y: 142,
    scheduleType: "summon",
    scheduleLabelAr: "🌊 وحوش خريطة بحر الموت (ظهور مستمر)",
    scheduleLabelEn: "🌊 Sea of Death Map Mobs (Continuous Spawn)",
    dropsAr: "مواد نادرة لبحر الموت، خبرة عالية، دروب لفل 130+",
    dropsEn: "Sea of Death rare materials, High EXP, Lv.130+ loot",
    source: "co.99.com/guide/monsters/sea_of_death.shtml",
  },
  {
    id: "blood_mine_boss",
    nameAr: "زعيم منجم الدم",
    nameEn: "Blood Mine Boss",
    category: "sea",
    level: "80+",
    hp: "Hourly Boss",
    mapId: "Blood Mine",
    mapAr: "منجم الدم",
    mapEn: "Blood Mine",
    coords: "344, 327",
    coordsNoteAr:
      "موثق من co.99.com: الدخول عبر Blood Mine في المدينة التوأم (344, 327) أو Mr. Coar (340, 323) من 00:00 حتى 21:00 بتوقيت السيرفر فقط (وفي Origin من 10:00 حتى 21:00 عند 313, 279). مغلق من 21:00 إلى 23:59 لقرعة وتوزيع الأرباح. يظهر الزعيم مرة كل ساعة (:00).",
    coordsNoteEn:
      "Verified from co.99.com: Enter via Blood Mine at Twin City (344, 327) or Mr. Coar (340, 323) from 00:00–21:00 EU Time only (Origin: 10:00–21:00 at 313, 279). Closed 21:00–23:59. Boss spawns hourly (:00).",
    x: 344,
    y: 327,
    scheduleType: "fixed_minutes",
    minutes: [0],
    euActiveHours: { start: 0, end: 21 }, // Open 00:00–21:00 EU (closed 21:00–23:59)
    scheduleLabelAr: "⏰ كل ساعة (:00) من 00:00 حتى 21:00 EU",
    scheduleLabelEn: "⏰ Hourly (:00) from 00:00 to 21:00 EU",
    dropsAr: "Gold Ore، كتاب الاجتهاد (Diligence Book)، شارات الدم (Blood Badges)",
    dropsEn: "Gold Ore, Diligence Book, Blood Badges",
    source: "co.99.com/guide/event/blood_mine.shtml",
  },
  {
    id: "hunting_hour_x10",
    nameAr: "ساعة الزعماء المضاعفة x10 (ملك الأفاعي والشؤم الدموي)",
    nameEn: "Daily x10 Boss Rush (Snake King / Bloody Banshee)",
    category: "sea",
    level: "90+",
    hp: "Daily Event",
    mapId: "Love Canyon",
    mapAr: "وادي الحب / الصحراء / جزيرة الطيور",
    mapEn: "New Areas (Love Canyon / Desert / Bird Island)",
    coords: "468, 203",
    coordsNoteAr:
      "ساعة مضاعفة الدروب 10 أضعاف يومياً من 19:00 إلى 20:00 بتوقيت السيرفر الأوروبي (= 20:00–21:00 الجزائر شتاءً). مدخل جزيرة الأفاعي: جزيرة الطيور (468, 203).",
    coordsNoteEn:
      "Daily 10x drop rate hour from 19:00 to 20:00 EU Server Time (Snake Islands NPC: Bird Island 468, 203).",
    x: 468,
    y: 203,
    scheduleType: "daily_eu",
    euHours: [{ h: 19, m: 0 }],
    scheduleLabelAr: "📅 يومياً 19:00–20:00 EU",
    scheduleLabelEn: "📅 Daily 19:00–20:00 EU Time",
    dropsAr: "فضة مضاعفة، +Stones، نيازك، كرات تنين (Dragon Balls)، مواد Animae",
    dropsEn: "Bonus Silver, +Stones, Meteors, Dragon Balls, Animae materials",
    source: "co.99.com/guide/event/new_server_benefits_-_apemount.shtml",
  },

  // ==================== CLASSIC FIELD BOSSES (GANODERMA & TITAN) ====================
  {
    id: "ganoderma",
    nameAr: "غانوديرما (زعيم الغابة الكلاسيكي)",
    nameEn: "Ganoderma",
    category: "small",
    level: "70–76",
    hp: "45,672",
    mapId: "Maple Forest",
    mapAr: "غابة القيقب — قلعة العنقاء",
    mapEn: "Maple Forest (Phoenix Castle)",
    coords: "659, 772",
    coordsNoteAr: "الإحداثيات الرسمية في غابة القيقب (قلعة العنقاء) عند (659, 772).",
    coordsNoteEn: "Official Maple Forest coordinates: (659, 772).",
    x: 659,
    y: 772,
    scheduleType: "respawn",
    respawnMinutes: 60,
    dropsAr: "كرات تنين (Dragon Balls)، عتاد Super / Elite، نيازك",
    dropsEn: "Dragon Balls, Super / Elite gear, Meteors",
    source: "co.99.com/guide/monsters/monsters2.shtml",
  },
  {
    id: "titan",
    nameAr: "تايتان (زعيم مدينة القردة الكلاسيكي)",
    nameEn: "Titan",
    category: "small",
    level: "75–81",
    hp: "54,312",
    mapId: "Love Canyon",
    mapAr: "وادي الحب — مدينة القردة",
    mapEn: "Love Canyon (Ape City)",
    coords: "232, 461",
    coordsNoteAr: "الإحداثيات الرسمية في وادي الحب (مدينة القردة) عند (232, 461).",
    coordsNoteEn: "Official Love Canyon coordinates: (232, 461).",
    x: 232,
    y: 461,
    scheduleType: "respawn",
    respawnMinutes: 60,
    dropsAr: "كرات تنين (Dragon Balls)، عتاد Super / Elite، نيازك",
    dropsEn: "Dragon Balls, Super / Elite gear, Meteors",
    source: "co.99.com/guide/monsters/monsters3.shtml",
  },

  // ==================== 23 OFFICIAL SMALL BOSSES (co.99.com — 60 MIN RESPAWN) ====================
  // Wind Plain (4)
  { id: "flying_rooster", nameAr: "الديك الطائر", nameEn: "Flying Rooster", category: "small", level: "3", hp: "33", mapId: "Wind Plain", mapAr: "سهل الرياح — المدينة التوأم", mapEn: "Wind Plain (Twin City)", coords: "388, 444", coordsNoteAr: "سهل الرياح (المدينة التوأم) عند (388, 444) — إعادة الظهور الرسمية: كل 60 دقيقة.", coordsNoteEn: "Wind Plain at (388, 444) — Official respawn: 60 minutes.", x: 388, y: 444, scheduleType: "respawn", respawnMinutes: 60, dropsAr: "10 Study Points، أرواح قتالية (Martial Souls)، باقات صقل", dropsEn: "10 Study Points, Martial Souls, Refinery Packs", source: "co.99.com/guide/monsters/monsters1.shtml" },
  { id: "blue_cooer", nameAr: "الحمامة الزرقاء", nameEn: "Blue Cooer", category: "small", level: "10", hp: "81", mapId: "Wind Plain", mapAr: "سهل الرياح — المدينة التوأم", mapEn: "Wind Plain (Twin City)", coords: "388, 444", coordsNoteAr: "سهل الرياح (المدينة التوأم) عند (388, 444) — إعادة الظهور الرسمية: كل 60 دقيقة.", coordsNoteEn: "Wind Plain at (388, 444) — Official respawn: 60 minutes.", x: 388, y: 444, scheduleType: "respawn", respawnMinutes: 60, dropsAr: "10 Study Points، Martial Souls، إكسسوارات، Refinery Pack", dropsEn: "10 Study Points, Martial Souls, Accessories, Refinery Pack", source: "co.99.com/guide/monsters/monsters1.shtml" },
  { id: "game_bird", nameAr: "طائر الصيد", nameEn: "Game Bird", category: "small", level: "15", hp: "138", mapId: "Wind Plain", mapAr: "سهل الرياح — المدينة التوأم", mapEn: "Wind Plain (Twin City)", coords: "418, 682", coordsNoteAr: "سهل الرياح (المدينة التوأم) عند (418, 682) — إعادة الظهور الرسمية: كل 60 دقيقة.", coordsNoteEn: "Wind Plain at (418, 682) — Official respawn: 60 minutes.", x: 418, y: 682, scheduleType: "respawn", respawnMinutes: 60, dropsAr: "10 Study Points، Martial Souls، إكسسوارات، Refinery Pack", dropsEn: "10 Study Points, Martial Souls, Accessories, Refinery Pack", source: "co.99.com/guide/monsters/monsters1.shtml" },
  { id: "war_ghost", nameAr: "شبح الحرب", nameEn: "War Ghost", category: "small", level: "20", hp: "548", mapId: "Wind Plain", mapAr: "سهل الرياح — المدينة التوأم", mapEn: "Wind Plain (Twin City)", coords: "98, 325", coordsNoteAr: "سهل الرياح (المدينة التوأم) عند (98, 325) — إعادة الظهور الرسمية: كل 60 دقيقة.", coordsNoteEn: "Wind Plain at (98, 325) — Official respawn: 60 minutes.", x: 98, y: 325, scheduleType: "respawn", respawnMinutes: 60, dropsAr: "10 Study Points، Martial Souls، إكسسوارات، Refinery Pack", dropsEn: "10 Study Points, Martial Souls, Accessories, Refinery Pack", source: "co.99.com/guide/monsters/monsters1.shtml" },

  // Maple Forest (4)
  { id: "fire_snake", nameAr: "أفعى النار", nameEn: "Fire Snake", category: "small", level: "30", hp: "667", mapId: "Maple Forest", mapAr: "غابة القيقب — قلعة العنقاء", mapEn: "Maple Forest (Phoenix Castle)", coords: "317, 77", coordsNoteAr: "غابة القيقب (قلعة العنقاء) عند (317, 77) — إعادة الظهور الرسمية: كل 60 دقيقة.", coordsNoteEn: "Maple Forest at (317, 77) — Official respawn: 60 minutes.", x: 317, y: 77, scheduleType: "respawn", respawnMinutes: 60, dropsAr: "10 Study Points، Martial Souls، إكسسوارات، Refinery Pack", dropsEn: "10 Study Points, Martial Souls, Accessories, Refinery Pack", source: "co.99.com/guide/monsters/monsters2.shtml" },
  { id: "cateran_boss", nameAr: "زعيم قطاع الطرق", nameEn: "Cateran Boss", category: "small", level: "35", hp: "817", mapId: "Maple Forest", mapAr: "غابة القيقب — قلعة العنقاء", mapEn: "Maple Forest (Phoenix Castle)", coords: "328, 227", coordsNoteAr: "غابة القيقب (قلعة العنقاء) عند (328, 227) — إعادة الظهور الرسمية: كل 60 دقيقة.", coordsNoteEn: "Maple Forest at (328, 227) — Official respawn: 60 minutes.", x: 328, y: 227, scheduleType: "respawn", respawnMinutes: 60, dropsAr: "10 Study Points، Martial Souls، إكسسوارات، Refinery Pack", dropsEn: "10 Study Points, Martial Souls, Accessories, Refinery Pack", source: "co.99.com/guide/monsters/monsters2.shtml" },
  { id: "blue_elf", nameAr: "الجني الأزرق", nameEn: "Blue Elf", category: "small", level: "40", hp: "999", mapId: "Maple Forest", mapAr: "غابة القيقب — قلعة العنقاء", mapEn: "Maple Forest (Phoenix Castle)", coords: "538, 272", coordsNoteAr: "غابة القيقب (قلعة العنقاء) عند (538, 272) — إعادة الظهور الرسمية: كل 60 دقيقة.", coordsNoteEn: "Maple Forest at (538, 272) — Official respawn: 60 minutes.", x: 538, y: 272, scheduleType: "respawn", respawnMinutes: 60, dropsAr: "10 Study Points، Martial Souls، إكسسوارات، Refinery Pack", dropsEn: "10 Study Points, Martial Souls, Accessories, Refinery Pack", source: "co.99.com/guide/monsters/monsters2.shtml" },
  { id: "elf_king", nameAr: "ملك الجان", nameEn: "Elf King", category: "small", level: "45", hp: "1,828", mapId: "Maple Forest", mapAr: "غابة القيقب — قلعة العنقاء", mapEn: "Maple Forest (Phoenix Castle)", coords: "532, 768", coordsNoteAr: "غابة القيقب (قلعة العنقاء) عند (532, 768) — إعادة الظهور الرسمية: كل 60 دقيقة.", coordsNoteEn: "Maple Forest at (532, 768) — Official respawn: 60 minutes.", x: 532, y: 768, scheduleType: "respawn", respawnMinutes: 60, dropsAr: "10 Study Points، Martial Souls، إكسسوارات، Refinery Pack", dropsEn: "10 Study Points, Martial Souls, Accessories, Refinery Pack", source: "co.99.com/guide/monsters/monsters2.shtml" },

  // Love Canyon (4)
  { id: "smart_monkey", nameAr: "القرد الذكي", nameEn: "Smart Monkey", category: "small", level: "50", hp: "2,199", mapId: "Love Canyon", mapAr: "وادي الحب — مدينة القردة", mapEn: "Love Canyon (Ape City)", coords: "608, 556", coordsNoteAr: "وادي الحب (مدينة القردة) عند (608, 556) — إعادة الظهور الرسمية: كل 60 دقيقة.", coordsNoteEn: "Love Canyon at (608, 556) — Official respawn: 60 minutes.", x: 608, y: 556, scheduleType: "respawn", respawnMinutes: 60, dropsAr: "10 Study Points، Martial Souls، إكسسوارات، Refinery Pack", dropsEn: "10 Study Points, Martial Souls, Accessories, Refinery Pack", source: "co.99.com/guide/monsters/monsters3.shtml" },
  { id: "roaring_ape", nameAr: "القرد الهائج", nameEn: "Roaring Ape", category: "small", level: "55", hp: "2,634", mapId: "Love Canyon", mapAr: "وادي الحب — مدينة القردة", mapEn: "Love Canyon (Ape City)", coords: "412, 231", coordsNoteAr: "وادي الحب (مدينة القردة) عند (412, 231) — إعادة الظهور الرسمية: كل 60 دقيقة.", coordsNoteEn: "Love Canyon at (412, 231) — Official respawn: 60 minutes.", x: 412, y: 231, scheduleType: "respawn", respawnMinutes: 60, dropsAr: "10 Study Points، Martial Souls، إكسسوارات، Refinery Pack", dropsEn: "10 Study Points, Martial Souls, Accessories, Refinery Pack", source: "co.99.com/guide/monsters/monsters3.shtml" },
  { id: "snow_ape", nameAr: "قرد الثلج", nameEn: "Snow Ape", category: "small", level: "60", hp: "3,184", mapId: "Love Canyon", mapAr: "وادي الحب — مدينة القردة", mapEn: "Love Canyon (Ape City)", coords: "200, 177", coordsNoteAr: "وادي الحب (مدينة القردة) عند (200, 177) — إعادة الظهور الرسمية: كل 60 دقيقة.", coordsNoteEn: "Love Canyon at (200, 177) — Official respawn: 60 minutes.", x: 200, y: 177, scheduleType: "respawn", respawnMinutes: 60, dropsAr: "10 Study Points، Martial Souls، إكسسوارات، Refinery Pack", dropsEn: "10 Study Points, Martial Souls, Accessories, Refinery Pack", source: "co.99.com/guide/monsters/monsters3.shtml" },
  { id: "crazy_snake", nameAr: "الأفعى المجنونة", nameEn: "Crazy Snake", category: "small", level: "65", hp: "4,771", mapId: "Love Canyon", mapAr: "وادي الحب — مدينة القردة", mapEn: "Love Canyon (Ape City)", coords: "232, 461", coordsNoteAr: "وادي الحب (مدينة القردة) عند (232, 461) — إعادة الظهور الرسمية: كل 60 دقيقة.", coordsNoteEn: "Love Canyon at (232, 461) — Official respawn: 60 minutes.", x: 232, y: 461, scheduleType: "respawn", respawnMinutes: 60, dropsAr: "10 Study Points، Martial Souls، إكسسوارات، Refinery Pack", dropsEn: "10 Study Points, Martial Souls, Accessories, Refinery Pack", source: "co.99.com/guide/monsters/monsters3.shtml" },

  // Desert (4)
  { id: "sand_devil", nameAr: "شيطان الرمل", nameEn: "Sand Devil", category: "small", level: "70", hp: "5,760", mapId: "Desert", mapAr: "مدينة الصحراء", mapEn: "Desert (Desert City)", coords: "565, 556", coordsNoteAr: "مدينة الصحراء عند (565, 556) — إعادة الظهور الرسمية: كل 60 دقيقة.", coordsNoteEn: "Desert at (565, 556) — Official respawn: 60 minutes.", x: 565, y: 556, scheduleType: "respawn", respawnMinutes: 60, dropsAr: "10 Study Points، Martial Souls، إكسسوارات، Refinery Pack", dropsEn: "10 Study Points, Martial Souls, Accessories, Refinery Pack", source: "co.99.com/guide/monsters/monsters4.shtml" },
  { id: "mount_monster", nameAr: "وحش الجبل", nameEn: "Mount Monster", category: "small", level: "75", hp: "7,358", mapId: "Desert", mapAr: "مدينة الصحراء", mapEn: "Desert (Desert City)", coords: "504, 333", coordsNoteAr: "مدينة الصحراء عند (504, 333) — إعادة الظهور الرسمية: كل 60 دقيقة.", coordsNoteEn: "Desert at (504, 333) — Official respawn: 60 minutes.", x: 504, y: 333, scheduleType: "respawn", respawnMinutes: 60, dropsAr: "10 Study Points، Martial Souls، إكسسوارات، Refinery Pack", dropsEn: "10 Study Points, Martial Souls, Accessories, Refinery Pack", source: "co.99.com/guide/monsters/monsters4.shtml" },
  { id: "stone_monster", nameAr: "وحش الحجر", nameEn: "Stone Monster", category: "small", level: "80", hp: "8,459", mapId: "Desert", mapAr: "مدينة الصحراء", mapEn: "Desert (Desert City)", coords: "250, 134", coordsNoteAr: "مدينة الصحراء عند (250, 134) — إعادة الظهور الرسمية: كل 60 دقيقة.", coordsNoteEn: "Desert at (250, 134) — Official respawn: 60 minutes.", x: 250, y: 134, scheduleType: "respawn", respawnMinutes: 60, dropsAr: "10 Study Points، Martial Souls، إكسسوارات، Refinery Pack", dropsEn: "10 Study Points, Martial Souls, Accessories, Refinery Pack", source: "co.99.com/guide/monsters/monsters4.shtml" },
  { id: "blade_monster", nameAr: "وحش الشفرة", nameEn: "Blade Monster", category: "small", level: "85", hp: "11,673", mapId: "Desert", mapAr: "مدينة الصحراء", mapEn: "Desert (Desert City)", coords: "122, 269", coordsNoteAr: "مدينة الصحراء عند (122, 269) — إعادة الظهور الرسمية: كل 60 دقيقة.", coordsNoteEn: "Desert at (122, 269) — Official respawn: 60 minutes.", x: 122, y: 269, scheduleType: "respawn", respawnMinutes: 60, dropsAr: "10 Study Points، Martial Souls، إكسسوارات، Refinery Pack", dropsEn: "10 Study Points, Martial Souls, Accessories, Refinery Pack", source: "co.99.com/guide/monsters/monsters4.shtml" },

  // Bird Island (3)
  { id: "bird_king", nameAr: "ملك الطيور", nameEn: "Bird King", category: "small", level: "90", hp: "13,422", mapId: "Bird Island", mapAr: "جزيرة الطيور", mapEn: "Bird Island", coords: "812, 548", coordsNoteAr: "جزيرة الطيور عند (812, 548) — إعادة الظهور الرسمية: كل 60 دقيقة.", coordsNoteEn: "Bird Island at (812, 548) — Official respawn: 60 minutes.", x: 812, y: 548, scheduleType: "respawn", respawnMinutes: 60, dropsAr: "10 Study Points، Martial Souls، إكسسوارات، Refinery Pack", dropsEn: "10 Study Points, Martial Souls, Accessories, Refinery Pack", source: "co.99.com/guide/monsters/monsters5.shtml" },
  { id: "silver_hawk", nameAr: "الصقر الفضي", nameEn: "Silver Hawk", category: "small", level: "95", hp: "15,432", mapId: "Bird Island", mapAr: "جزيرة الطيور", mapEn: "Bird Island", coords: "451, 676", coordsNoteAr: "جزيرة الطيور عند (451, 676) — إعادة الظهور الرسمية: كل 60 دقيقة.", coordsNoteEn: "Bird Island at (451, 676) — Official respawn: 60 minutes.", x: 451, y: 676, scheduleType: "respawn", respawnMinutes: 60, dropsAr: "10 Study Points، Martial Souls، إكسسوارات، Refinery Pack", dropsEn: "10 Study Points, Martial Souls, Accessories, Refinery Pack", source: "co.99.com/guide/monsters/monsters5.shtml" },
  { id: "robber", nameAr: "اللص", nameEn: "Robber", category: "small", level: "100", hp: "20,697", mapId: "Bird Island", mapAr: "جزيرة الطيور", mapEn: "Bird Island", coords: "309, 597", coordsNoteAr: "جزيرة الطيور عند (309, 597) — إعادة الظهور الرسمية: كل 60 دقيقة.", coordsNoteEn: "Bird Island at (309, 597) — Official respawn: 60 minutes.", x: 309, y: 597, scheduleType: "respawn", respawnMinutes: 60, dropsAr: "10 Study Points، Martial Souls، إكسسوارات، Refinery Pack", dropsEn: "10 Study Points, Martial Souls, Accessories, Refinery Pack", source: "co.99.com/guide/monsters/monsters5.shtml" },

  // Mystic Cave (4)
  { id: "flying_bat", nameAr: "الخفاش الطائر", nameEn: "Flying Bat", category: "small", level: "105", hp: "24,472", mapId: "Mystic Cave", mapAr: "القلعة الغامضة", mapEn: "Mystic Cave / Castle", coords: "362, 479", coordsNoteAr: "القلعة الغامضة عند (362, 479) — إعادة الظهور الرسمية: كل 60 دقيقة.", coordsNoteEn: "Mystic Castle at (362, 479) — Official respawn: 60 minutes.", x: 362, y: 479, scheduleType: "respawn", respawnMinutes: 60, dropsAr: "10 Study Points، Martial Souls، إكسسوارات، Refinery Pack", dropsEn: "10 Study Points, Martial Souls, Accessories, Refinery Pack", source: "co.99.com/guide/monsters/monsters6.shtml" },
  { id: "bloody_king", nameAr: "الملك الدموي", nameEn: "Bloody King", category: "small", level: "110", hp: "28,140", mapId: "Mystic Cave", mapAr: "القلعة الغامضة", mapEn: "Mystic Cave / Castle", coords: "388, 371", coordsNoteAr: "القلعة الغامضة عند (388, 371) — إعادة الظهور الرسمية: كل 60 دقيقة.", coordsNoteEn: "Mystic Castle at (388, 371) — Official respawn: 60 minutes.", x: 388, y: 371, scheduleType: "respawn", respawnMinutes: 60, dropsAr: "10 Study Points، Martial Souls، إكسسوارات، Refinery Pack", dropsEn: "10 Study Points, Martial Souls, Accessories, Refinery Pack", source: "co.99.com/guide/monsters/monsters6.shtml" },
  { id: "bull_devil", nameAr: "شيطان الثور", nameEn: "Bull Devil", category: "small", level: "115", hp: "35,050", mapId: "Mystic Cave", mapAr: "القلعة الغامضة", mapEn: "Mystic Cave / Castle", coords: "162, 319", coordsNoteAr: "القلعة الغامضة عند (162, 319) — إعادة الظهور الرسمية: كل 60 دقيقة.", coordsNoteEn: "Mystic Castle at (162, 319) — Official respawn: 60 minutes.", x: 162, y: 319, scheduleType: "respawn", respawnMinutes: 60, dropsAr: "10 Study Points، Martial Souls، إكسسوارات، Refinery Pack", dropsEn: "10 Study Points, Martial Souls, Accessories, Refinery Pack", source: "co.99.com/guide/monsters/monsters6.shtml" },
  { id: "green_devil", nameAr: "الشيطان الأخضر", nameEn: "Green Devil", category: "small", level: "120", hp: "60,460", mapId: "Mystic Cave", mapAr: "القلعة الغامضة", mapEn: "Mystic Cave / Castle", coords: "232, 175", coordsNoteAr: "القلعة الغامضة عند (232, 175) — إعادة الظهور الرسمية: كل 60 دقيقة.", coordsNoteEn: "Mystic Castle at (232, 175) — Official respawn: 60 minutes.", x: 232, y: 175, scheduleType: "respawn", respawnMinutes: 60, dropsAr: "10 Study Points، Martial Souls، إكسسوارات، Refinery Pack", dropsEn: "10 Study Points, Martial Souls, Accessories, Refinery Pack", source: "co.99.com/guide/monsters/monsters6.shtml" },
];
