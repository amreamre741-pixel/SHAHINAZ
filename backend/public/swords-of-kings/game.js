/* سيوف الملوك — SWORDS OF KINGS (Part 1: Citadel Engine) */
(() => {
  "use strict";

  const STORAGE_KEY = "sok_save_v1";
  const WORLD_W = 1264;
  const WORLD_H = 848;
  const FREE_FINISH_SEC = 5;

  const RES_META = {
    food: { id: "food", name: "الغذاء", ico: "ico-food", color: "#fde047" },
    wood: { id: "wood", name: "الأخشاب", ico: "ico-wood", color: "#fb923c" },
    iron: { id: "iron", name: "الحديد", ico: "ico-iron", color: "#cbd5e1" },
    gold: { id: "gold", name: "الذهب", ico: "ico-gold", color: "#facc15" },
  };

  const BUILDINGS = {
    keep: {
      id: "keep",
      name: "القلعة الملكية",
      category: "القيادة",
      x: 50.0,
      y: 17.5,
      w: 22.0,
      sprite: "./assets/keep.webp",
      maxLvl: 15,
      ico: "ico-king-crest",
      desc: "قلب المملكة وعرش السيادة. ترقيتها ترفع الحد الأقصى لجميع المباني وتزيد سعة المسيرة والقيادة.",
    },
    academy: {
      id: "academy",
      name: "الأكاديمية الملكية",
      category: "التطوير",
      x: 32.5,
      y: 34.0,
      w: 11.5,
      sprite: "./assets/academy.webp",
      maxLvl: 15,
      ico: "ico-research",
      desc: "مجمع العلماء والخبراء العسكريين. طوّر فيه علوم الاقتصاد وأسلحة المعارك.",
    },
    barracks: {
      id: "barracks",
      name: "ثكنة المشاة",
      category: "عسكري",
      troopCat: "infantry",
      x: 41.5,
      y: 37.5,
      w: 10.5,
      sprite: "./assets/barracks.webp",
      maxLvl: 15,
      ico: "ico-army",
      desc: "تدرّب حملة السيوف والدروع الثقيلة لصد الهجمات وحماية المقدمة.",
    },
    archery: {
      id: "archery",
      name: "ميدان الرماة",
      category: "عسكري",
      troopCat: "archer",
      x: 28.5,
      y: 42.5,
      w: 11.2,
      sprite: "./assets/archery.webp",
      maxLvl: 15,
      ico: "ico-army",
      desc: "يدرّب رماة القوس والقناصة لإمطار صفوف العدو بالسهام الخارقة.",
    },
    treasury: {
      id: "treasury",
      name: "بيت المال والخزينة",
      category: "اقتصاد",
      produces: "gold",
      x: 35.8,
      y: 47.2,
      w: 9.8,
      sprite: "./assets/treasury.webp",
      maxLvl: 15,
      ico: "ico-gold",
      desc: "يدير الضرائب الملكية ويسك العملات الذهبية لتمويل الإمبراطورية.",
    },
    hospital: {
      id: "hospital",
      name: "المستشفى الميداني",
      category: "الدعم",
      x: 67.5,
      y: 33.5,
      w: 11.5,
      sprite: "./assets/hospital.webp",
      maxLvl: 15,
      ico: "ico-shield",
      desc: "يعالج الجنود المصابين بعد المعارك ويرفع القدرة الاستيعابية للجرحى.",
    },
    stables: {
      id: "stables",
      name: "الإسطبلات الملكية",
      category: "عسكري",
      troopCat: "cavalry",
      x: 59.0,
      y: 39.0,
      w: 11.2,
      sprite: "./assets/stables.webp",
      maxLvl: 15,
      ico: "ico-army",
      desc: "تُخرّج الفرسان المدرعين لاقتحام صفوف الأعداء والمناورة السريعة.",
    },
    siege: {
      id: "siege",
      name: "ورشة الحصار",
      category: "عسكري",
      troopCat: "siege",
      x: 73.5,
      y: 41.0,
      w: 11.2,
      sprite: "./assets/siege.webp",
      maxLvl: 15,
      ico: "ico-hammer",
      desc: "تصنع المجانيق والكباش الحربية لتحطيم أسوار القلاع المعادية.",
    },
    wall: {
      id: "wall",
      name: "السور والبوابة",
      category: "الدفاع",
      x: 47.8,
      y: 54.0,
      w: 11.5,
      sprite: "./assets/wall.webp",
      maxLvl: 15,
      ico: "ico-shield",
      desc: "خط الدفاع الأول عن القلعة؛ يضاعف متانة الحصون ويحمي الموارد.",
    },
    sawmill: {
      id: "sawmill",
      name: "منشرة الأخشاب",
      category: "اقتصاد",
      produces: "wood",
      x: 18.0,
      y: 58.5,
      w: 11.5,
      sprite: "./assets/sawmill.webp",
      maxLvl: 15,
      ico: "ico-wood",
      desc: "توفر الأخشاب المعالجة لبناء الثكنات وآلات الحصار.",
    },
    farm: {
      id: "farm",
      name: "المزرعة الملكية",
      category: "اقتصاد",
      produces: "food",
      x: 25.0,
      y: 74.2,
      w: 13.2,
      sprite: "./assets/farm.webp",
      maxLvl: 15,
      ico: "ico-food",
      desc: "تنتج القمح والغذاء اللازم لإمداد الجيش وتوسيع الصفوف.",
    },
    ironmine: {
      id: "ironmine",
      name: "منجم الحديد",
      category: "اقتصاد",
      produces: "iron",
      x: 88.0,
      y: 21.5,
      w: 12.2,
      sprite: "./assets/ironmine.webp",
      maxLvl: 15,
      ico: "ico-iron",
      desc: "يستخرج خام الحديد الصلب لصياغة السيوف والدروع الفولاذية.",
    },
  };

  const BUILDING_ORDER = Object.values(BUILDINGS).sort((a, b) => a.y - b.y);

  const TROOP_CATS = {
    infantry: {
      cat: "infantry",
      name: "المشاة",
      buildingId: "barracks",
      img: "./assets/troop_infantry.webp",
      tiers: [
        { id: "inf_1", tier: 1, reqLvl: 1, name: "مجند سيف", atk: 12, def: 18, hp: 32, power: 2, food: 22, wood: 14, iron: 4 },
        { id: "inf_2", tier: 2, reqLvl: 3, name: "حامل رمح مدرع", atk: 20, def: 30, hp: 52, power: 4, food: 38, wood: 24, iron: 12 },
        { id: "inf_3", tier: 3, reqLvl: 5, name: "فارس حرس القصر", atk: 34, def: 50, hp: 86, power: 7, food: 65, wood: 40, iron: 24 },
        { id: "inf_4", tier: 4, reqLvl: 7, name: "حارس العرش الملكي", atk: 58, def: 85, hp: 145, power: 12, food: 110, wood: 65, iron: 48 },
      ],
    },
    cavalry: {
      cat: "cavalry",
      name: "الفرسان",
      buildingId: "stables",
      img: "./assets/troop_cavalry.webp",
      tiers: [
        { id: "cav_1", tier: 1, reqLvl: 1, name: "كشاف خيالة", atk: 16, def: 14, hp: 28, power: 2, food: 26, wood: 16, iron: 6 },
        { id: "cav_2", tier: 2, reqLvl: 3, name: "فارس الرمح الخفيف", atk: 28, def: 24, hp: 46, power: 4, food: 44, wood: 28, iron: 14 },
        { id: "cav_3", tier: 3, reqLvl: 5, name: "فارس الفولاذ", atk: 46, def: 40, hp: 78, power: 7, food: 74, wood: 45, iron: 28 },
        { id: "cav_4", tier: 4, reqLvl: 7, name: "فرسان الصاعقة الملكية", atk: 78, def: 66, hp: 130, power: 12, food: 125, wood: 72, iron: 54 },
      ],
    },
    archer: {
      cat: "archer",
      name: "الرماة",
      buildingId: "archery",
      img: "./assets/troop_archer.webp",
      tiers: [
        { id: "arc_1", tier: 1, reqLvl: 1, name: "رامي قوس قصير", atk: 20, def: 10, hp: 22, power: 2, food: 16, wood: 24, iron: 5 },
        { id: "arc_2", tier: 2, reqLvl: 3, name: "قناص القوس الطويل", atk: 34, def: 18, hp: 36, power: 4, food: 28, wood: 42, iron: 12 },
        { id: "arc_3", tier: 3, reqLvl: 5, name: "نبال النشاب الثقيل", atk: 56, def: 30, hp: 62, power: 7, food: 46, wood: 72, iron: 24 },
        { id: "arc_4", tier: 4, reqLvl: 7, name: "رماة الأسهم النارية", atk: 92, def: 48, hp: 105, power: 12, food: 78, wood: 120, iron: 46 },
      ],
    },
    siege: {
      cat: "siege",
      name: "الحصار",
      buildingId: "siege",
      img: "./assets/troop_siege.webp",
      tiers: [
        { id: "sie_1", tier: 1, reqLvl: 1, name: "كبش خشبي", atk: 24, def: 16, hp: 40, power: 3, food: 18, wood: 32, iron: 14 },
        { id: "sie_2", tier: 2, reqLvl: 3, name: "منجنيق ميداني", atk: 42, def: 28, hp: 68, power: 5, food: 30, wood: 56, iron: 26 },
        { id: "sie_3", tier: 3, reqLvl: 5, name: "برج اقتحام محصن", atk: 68, def: 46, hp: 112, power: 9, food: 50, wood: 94, iron: 48 },
        { id: "sie_4", tier: 4, reqLvl: 7, name: "منجنيق السلطان العملاق", atk: 112, def: 74, hp: 180, power: 15, food: 82, wood: 156, iron: 84 },
      ],
    },
  };

  const ALL_TROOPS = Object.values(TROOP_CATS).flatMap((c) =>
    c.tiers.map((t) => ({ ...t, cat: c.cat, catName: c.name, img: c.img, buildingId: c.buildingId }))
  );
  const TROOP_BY_ID = Object.fromEntries(ALL_TROOPS.map((t) => [t.id, t]));

  const TECHS = [
    {
      id: "harvest_art",
      branch: "economy",
      name: "فن الحصاد الملكي",
      maxLvl: 5,
      perLvlText: "+12% إنتاج الغذاء",
      desc: "تحسين قنوات الري وتناوب المحاصيل لزيادة القمح.",
      baseCost: { food: 400, wood: 600, iron: 150 },
    },
    {
      id: "forestry",
      branch: "economy",
      name: "تقطيع الأخشاب المتقدم",
      maxLvl: 5,
      perLvlText: "+12% إنتاج الأخشاب",
      desc: "مناشير مزدوجة تسرع تجهيز الألواح والكتل.",
      baseCost: { food: 550, wood: 450, iron: 180 },
    },
    {
      id: "metallurgy",
      branch: "economy",
      name: "صهر المعادن والسبك",
      maxLvl: 5,
      perLvlText: "+12% إنتاج الحديد والذهب",
      desc: "أفران صهر عالية الحرارة لاستخلاص أنقى السبائك.",
      baseCost: { food: 650, wood: 650, iron: 350 },
    },
    {
      id: "masonry",
      branch: "economy",
      name: "هندسة البناء السريع",
      maxLvl: 5,
      perLvlText: "-8% زمن الترقية والبناء",
      desc: "تنظيم الرافعات والعمال لإنشاء الحصون بزمن قياسي.",
      baseCost: { food: 700, wood: 850, iron: 300 },
    },
    {
      id: "conscription",
      branch: "warfare",
      name: "التعبئة العسكرية",
      maxLvl: 5,
      perLvlText: "-8% زمن التدريب وسعة أكبر",
      desc: "تكثيف التدريب في الثكنات لتجهيز الكتائب بسرعة.",
      baseCost: { food: 800, wood: 600, iron: 320 },
    },
    {
      id: "forged_blades",
      branch: "warfare",
      name: "حدادة النصال المصقولة",
      maxLvl: 5,
      perLvlText: "+8% هجوم جميع القوات",
      desc: "شحذ السيوف ورؤوس السهام بالفولاذ الدمشقي.",
      baseCost: { food: 850, wood: 750, iron: 500 },
    },
    {
      id: "royal_armor",
      branch: "warfare",
      name: "دروع الصفائح الملكية",
      maxLvl: 5,
      perLvlText: "+8% دفاع جميع القوات",
      desc: "تصفيح الفرسان والمشاة بدروع مقاومة للرماح.",
      baseCost: { food: 850, wood: 750, iron: 540 },
    },
    {
      id: "triage",
      branch: "warfare",
      name: "الإسعاف الحربي الميداني",
      maxLvl: 5,
      perLvlText: "+20% سعة المستشفى وسرعة العلاج",
      desc: "تدريب الأطباء الملكيين لإنقاذ أكبر عدد من الجرحى.",
      baseCost: { food: 700, wood: 700, iron: 280 },
    },
  ];
  const TECH_BY_ID = Object.fromEntries(TECHS.map((t) => [t.id, t]));

  const ITEM_DEFS = {
    sp_15s: {
      id: "sp_15s",
      name: "مسرّع تكتيكي (15 ثانية)",
      cat: "speedup",
      ico: "ico-hourglass",
      sec: 15,
      desc: "يقلص وقت البناء أو التدريب أو الأبحاث النشط بمقدار 15 ثانية فوراً.",
    },
    sp_1m: {
      id: "sp_1m",
      name: "تسريع ملكي (1 دقيقة)",
      cat: "speedup",
      ico: "ico-hourglass",
      sec: 60,
      desc: "يسرّع أي عملية جارية بمقدار دقيقة كاملة.",
    },
    sp_5m: {
      id: "sp_5m",
      name: "تسريع إمبراطوري (5 دقائق)",
      cat: "speedup",
      ico: "ico-hourglass",
      sec: 300,
      desc: "يسرّع أي عملية جارية بمقدار 5 دقائق كاملة.",
    },
    chest_food_5k: {
      id: "chest_food_5k",
      name: "صندوق مؤن (5,000 غذاء)",
      cat: "resource",
      ico: "ico-food",
      res: "food",
      amount: 5000,
      desc: "يُضاف 5,000 وحدة قمح طازج مباشرة إلى خزينة القلعة.",
    },
    chest_wood_5k: {
      id: "chest_wood_5k",
      name: "عربة أخشاب (5,000 خشب)",
      cat: "resource",
      ico: "ico-wood",
      res: "wood",
      amount: 5000,
      desc: "يُضاف 5,000 وحدة خشب صلب مباشرة إلى مستودعاتك.",
    },
    chest_iron_2k: {
      id: "chest_iron_2k",
      name: "سبائك مصهورة (2,000 حديد)",
      cat: "resource",
      ico: "ico-iron",
      res: "iron",
      amount: 2000,
      desc: "يُضاف 2,000 سبيكة حديد نقي لصناعة العتاد والترقيات.",
    },
    chest_gold_100: {
      id: "chest_gold_100",
      name: "صرة ذهب سلطاني (100 ذهب)",
      cat: "resource",
      ico: "ico-gold",
      res: "gold",
      amount: 100,
      desc: "عملات ذهبية خالصة للإنهاء الفوري والتجارة الملكية.",
    },
    shield_8h: {
      id: "shield_8h",
      name: "درع السلام (8 ساعات)",
      cat: "boost",
      ico: "ico-shield",
      hours: 8,
      desc: "يحمي قلعتك ومواردك من أي هجوم خارجي لمدة 8 ساعات.",
    },
    sp_march_50: {
      id: "sp_march_50",
      name: "مسرّع مسيرة (50%)",
      cat: "march_speedup",
      ico: "ico-march",
      pct: 0.5,
      desc: "يقلص الزمن المتبقي لمسيرة جيشك في خريطة المملكة إلى النصف فوراً.",
    },
  };

  const QUESTS = [
    {
      id: "q_keep2",
      title: "ترقية القلعة الملكية إلى المستوى 2",
      desc: "تعزيز أساسات القلعة لفتح مستويات بناء أعلى.",
      reward: { food: 1200, wood: 1200, gold: 40 },
      check: (s) => s.buildings.keep >= 2,
      go: () => focusBuilding("keep", true),
    },
    {
      id: "q_farm2",
      title: "ترقية المزرعة الملكية إلى المستوى 2",
      desc: "ضاعف إنتاج القمح لتغذية الجيوش المتنامية.",
      reward: { food: 1000, wood: 800, item: "sp_15s" },
      check: (s) => s.buildings.farm >= 2,
      go: () => focusBuilding("farm", true),
    },
    {
      id: "q_saw2",
      title: "ترقية منشرة الأخشاب إلى المستوى 2",
      desc: "وفّر إمداداً متواصلاً من الأخشاب لبناء القلعة.",
      reward: { wood: 1400, iron: 300, item: "sp_15s" },
      check: (s) => s.buildings.sawmill >= 2,
      go: () => focusBuilding("sawmill", true),
    },
    {
      id: "q_train_first",
      title: "تجنيد 100 مقاتل في صفوف الجيش",
      desc: "درّب المشاة أو الرماة أو الفرسان لتصل قوتك العددية إلى 100 جندي.",
      reward: { food: 1600, wood: 1600, gold: 50 },
      check: (s) => getTotalTroops(s) >= 100,
      go: () => openTrainModal("barracks"),
    },
    {
      id: "q_heal",
      title: "علاج الجرحى في المستشفى الميداني",
      desc: "أعد المصابين من مناوشة الحدود إلى الخدمة القتالية.",
      reward: { food: 1200, iron: 600, gold: 45 },
      check: (s) => s.stats.healedCount >= 1 || getTotalWounded(s) === 0,
      go: () => openArmyModal("hospital"),
    },
    {
      id: "q_scout1",
      title: "استطلاع أراضي المملكة بالكشافة",
      desc: "افتح خريطة المملكة وأرسل كشافة لاكتشاف حامية معسكر أو قلعة عدو.",
      reward: { food: 1200, wood: 1200, item: "sp_march_50" },
      check: (s) => (s.stats.scoutsDone || 0) >= 1,
      go: () => window.SOK_WORLD?.focusQuestTarget("barbarian"),
    },
    {
      id: "q_barb1",
      title: "دحر معسكر برابرة في خريطة المملكة",
      desc: "أرسل مسيرة عسكرية للقضاء على أحد معسكرات البرابرة وغنم الموارد.",
      reward: { food: 1800, wood: 1800, iron: 600, gold: 45 },
      check: (s) => (s.stats.barbariansDefeated || 0) >= 1,
      go: () => window.SOK_WORLD?.focusQuestTarget("barbarian"),
    },
    {
      id: "q_gather1",
      title: "جمع الموارد من الأراضي البرية",
      desc: "سيّر جنودك لاحتلال منجم أو مزرعة برية وجلب الغنائم.",
      reward: { food: 1500, wood: 1500, gold: 40 },
      check: (s) => (s.stats.gathersDone || 0) >= 1,
      go: () => window.SOK_WORLD?.focusQuestTarget("resource"),
    },
    {
      id: "q_research1",
      title: "إنجاز أول بحث علمي في الأكاديمية",
      desc: "استثمر في علوم الاقتصاد أو الحرب لترقية تقنية واحدة على الأقل.",
      reward: { food: 1800, wood: 1800, iron: 600 },
      check: (s) => Object.values(s.tech).some((v) => v >= 1),
      go: () => openAcademyModal(),
    },
    {
      id: "q_harvest",
      title: "تحصيل الموارد من مباني الإنتاج",
      desc: "انقر على فقاعات الحصاد المضيئة فوق المزرعة أو المنجم أو بيت المال.",
      reward: { food: 1000, wood: 1000, gold: 35 },
      check: (s) => s.stats.harvestClicks >= 1,
      go: () => focusBuilding("treasury", false),
    },
    {
      id: "q_keep3",
      title: "ترقية القلعة الملكية إلى المستوى 3",
      desc: "افتح الفئة الثانية من القوات والمنشآت المطورة.",
      reward: { food: 2800, wood: 2800, iron: 1100, gold: 80 },
      check: (s) => s.buildings.keep >= 3,
      go: () => focusBuilding("keep", true),
    },
    {
      id: "q_t2_unlock",
      title: "ترقية ثكنة المشاة إلى المستوى 3",
      desc: "افتح تدريب حامل الرمح المدرع (T2) لتعزيز قلب المعركة.",
      reward: { food: 2500, iron: 1200, gold: 70 },
      check: (s) => s.buildings.barracks >= 3,
      go: () => focusBuilding("barracks", true),
    },
    {
      id: "q_rival1",
      title: "تحطيم قلعة أمير حرب منافس",
      desc: "شن هجوماً حاسماً على إحدى قلاع أمراء الحرب في خريطة المملكة.",
      reward: { food: 4000, wood: 4000, iron: 2000, gold: 100 },
      check: (s) => (s.stats.rivalsDefeated || 0) >= 1,
      go: () => window.SOK_WORLD?.focusQuestTarget("rival"),
    },
    {
      id: "q_defend1",
      title: "صد غارة مضادة على قلعتك",
      desc: "تصدَّ لغارة العدو بنجاح بأسوارك وجنودك أو احمِ القلعة بدرع السلام.",
      reward: { food: 3500, wood: 3500, iron: 1600, gold: 90 },
      check: (s) => (s.stats.raidsDefended || 0) >= 1,
      go: () => window.SOK_WORLD?.focusQuestTarget("raid"),
    },
    {
      id: "q_power5k",
      title: "الوصول إلى قوة إمبراطورية 5,000",
      desc: "ابنِ حصونك ودرّب قواتك وطوّر تقنياتك لتصل قوتك إلى 5,000.",
      reward: { food: 4000, wood: 4000, iron: 2000, gold: 120 },
      check: (s) => calcPower(s).total >= 5000,
      go: () => openArmyModal("army"),
    },
    {
      id: "q_wall3",
      title: "تحصين السور والبوابة إلى المستوى 3",
      desc: "اجعل أسوار قلعتك عصية على الكسر في مواجهة الغزاة.",
      reward: { wood: 3500, iron: 1800, gold: 90 },
      check: (s) => s.buildings.wall >= 3,
      go: () => focusBuilding("wall", true),
    },
    {
      id: "q_keep5",
      title: "تاج السيادة: القلعة الملكية مستوى 5",
      desc: "افتح الفئة الثالثة (T3) من نخبة الجيوش وسرّع المسيرة الإمبراطورية.",
      reward: { food: 8000, wood: 8000, iron: 4000, gold: 250 },
      check: (s) => s.buildings.keep >= 5,
      go: () => focusBuilding("keep", true),
    },
    {
      id: "q_citadel",
      title: "الفتح الأعظم: القلعة الإمبراطورية",
      desc: "اسحق الحرس الملكي في القلعة الإمبراطورية وسط الخريطة لتصبح ملك الملوك!",
      reward: { food: 12000, wood: 12000, iron: 6000, gold: 400 },
      check: (s) => (s.stats.citadelConquered || 0) >= 1,
      go: () => window.SOK_WORLD?.focusQuestTarget("citadel"),
    },
  ];

  // ===== INITIAL STATE =====
  function createDefaultState() {
    const now = Date.now();
    return {
      version: 2,
      lordName: "الملك الفاتح",
      castleName: "قلعة المجد",
      vipLevel: 1,
      resources: {
        food: 9500,
        wood: 9500,
        iron: 4800,
        gold: 500,
      },
      pendingHarvest: {
        farm: 140,
        sawmill: 140,
        ironmine: 85,
        treasury: 18,
      },
      buildings: {
        keep: 1,
        farm: 1,
        sawmill: 1,
        ironmine: 1,
        treasury: 1,
        barracks: 1,
        stables: 1,
        archery: 1,
        siege: 1,
        academy: 1,
        hospital: 1,
        wall: 1,
      },
      troops: {
        inf_1: 40,
        cav_1: 15,
        arc_1: 25,
        sie_1: 5,
      },
      wounded: {
        inf_1: 12,
      },
      tech: {
        harvest_art: 0,
        forestry: 0,
        metallurgy: 0,
        masonry: 0,
        conscription: 0,
        forged_blades: 0,
        royal_armor: 0,
        triage: 0,
      },
      bag: {
        sp_15s: 6,
        sp_1m: 4,
        sp_5m: 2,
        sp_march_50: 4,
        chest_food_5k: 2,
        chest_wood_5k: 2,
        chest_iron_2k: 2,
        chest_gold_100: 1,
        shield_8h: 2,
      },
      queues: {
        build: null, // { id, targetLvl, startedAt, endAt, totalMs }
        train: null, // { troopId, buildingId, qty, startedAt, endAt, totalMs }
        research: null, // { techId, targetLvl, startedAt, endAt, totalMs }
        heal: null, // { units: {...}, count, startedAt, endAt, totalMs }
      },
      claimedQuests: [],
      mail: [
        {
          id: "m_welcome",
          type: "system",
          title: "مرسوم التتويج الملكي",
          sender: "مستشار الديوان",
          time: "منذ قليل",
          read: false,
          body: "مرحباً بك أيها القائد في «سيوف الملوك». قلاعنا صامدة ومخازننا جاهزة: طوّر القلعة الملكية، درّب الفرسان والمشاة، وطوّر تقنيات الأكاديمية. عند معالجتك لجرحى مناوشة الحدود في المستشفى الميداني سيستعيد الجيش كامل جاهزيته.",
        },
        {
          id: "m_part2_live",
          type: "system",
          title: "بوابة المملكة مفتوحة الآن!",
          sender: "قائد الكشافة",
          time: "الآن",
          read: false,
          body: "انقر على زر «المملكة» أسفل الشاشة للخروج إلى خريطة العالم! استكشف معسكرات البرابرة ومناجم الموارد البرية وقلاع أمراء الحرب، وسيّر جيوشك للمعارك والغنائم، مع متابعة كافة تقارير الحرب في البريد.",
        },
      ],
      stats: {
        harvestClicks: 0,
        healedCount: 0,
        upgradesDone: 0,
        trainedTotal: 85,
        scoutsDone: 0,
        barbariansDefeated: 0,
        gathersDone: 0,
        rivalsDefeated: 0,
        raidsDefended: 0,
        citadelConquered: 0,
      },
      world: {
        initialized: false,
        part2GiftGranted: true,
        tiles: [],
        marches: [],
        incomingRaids: [],
        nextAutoRaidAt: 0,
        scoutedIds: {},
        conqueredIds: [],
      },
      shieldUntil: now + 8 * 3600 * 1000,
      lastTickAt: now,
    };
  }

  let state = loadState();
  let selectedBuildingId = null;
  let activeModal = null; // { type, params }
  let openPopoverRes = null;
  let viewMode = "castle"; // "castle" | "kingdom"

  // Camera state (world coordinates)
  const cam = {
    x: 0,
    y: 0,
    scale: 1.0,
    minScale: 0.72,
    maxScale: 1.85,
  };

  // DOM Cache
  const $ = (id) => document.getElementById(id);
  const dom = {
    viewport: $("castle-viewport"),
    kingdomViewport: $("kingdom-viewport"),
    world: $("castle-world"),
    groundFxCanvas: $("ground-fx-canvas"),
    castleGround: document.querySelector(".castle-ground"),
    buildingsLayer: $("buildings-layer"),
    ambientCanvas: $("ambient-canvas"),
    fxLayer: $("floating-fx-layer"),
    radialMenu: $("radial-menu"),
    queueStack: $("queue-stack"),
    resPopover: $("res-popover"),
    pinnedQuest: $("pinned-quest"),
    toastContainer: $("toast-container"),
    modalBackdrop: $("modal-backdrop"),
    modalTitle: $("modal-title"),
    modalClose: $("modal-close"),
    modalBody: $("modal-body"),
    hudLordLevel: $("hud-lord-level"),
    hudLordName: $("hud-lord-name"),
    hudPower: $("hud-power"),
    hudShieldText: $("hud-shield-text"),
    resFood: $("res-food"),
    resWood: $("res-wood"),
    resIron: $("res-iron"),
    resGold: $("res-gold"),
    badgeQuests: $("badge-quests"),
    badgeMail: $("badge-mail"),
    btnRecenter: $("btn-recenter"),
    dockWorldIcon: $("dock-world-icon"),
    dockWorldLabel: $("dock-world-label"),
  };

  // ===== UTILITIES =====
  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function svgIcon(id, cls = "svg-ico-sm") {
    return `<svg class="${cls}" aria-hidden="true"><use href="#${id}" /></svg>`;
  }

  function fmtNum(n) {
    n = Math.floor(Number(n) || 0);
    if (n >= 1000000) return `${(n / 1000000).toFixed(2).replace(/\.00$/, "")}M`;
    if (n >= 100000) return `${Math.floor(n / 1000)}K`;
    return n.toLocaleString("en-US");
  }

  function fmtFull(n) {
    return Math.floor(Number(n) || 0).toLocaleString("en-US");
  }

  function fmtTime(sec) {
    sec = Math.max(0, Math.ceil(sec));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    const pad = (x) => String(x).padStart(2, "0");
    if (h > 0) return `${h}:${pad(m)}:${pad(s)}`;
    return `${pad(m)}:${pad(s)}`;
  }

  function showToast(msg) {
    while (dom.toastContainer.firstElementChild) {
      dom.toastContainer.firstElementChild.remove();
    }
    const el = document.createElement("div");
    el.className = "toast-pill";
    el.textContent = msg;
    dom.toastContainer.appendChild(el);
    setTimeout(() => {
      el.style.transition = "opacity 0.25s ease";
      el.style.opacity = "0";
      setTimeout(() => el.remove(), 260);
    }, 2200);
  }

  function spawnFloatGain(pctX, pctY, text, color = "#fde047") {
    const el = document.createElement("div");
    el.className = "float-gain";
    el.style.left = `${pctX}%`;
    el.style.top = `${pctY}%`;
    el.style.color = color;
    el.textContent = text;
    dom.fxLayer.appendChild(el);
    setTimeout(() => el.remove(), 1180);
  }

  // ===== FORMULAS & GAME ECONOMY =====
  function getHourlyRates(s = state) {
    const farmMult = 1 + (s.tech.harvest_art || 0) * 0.12;
    const woodMult = 1 + (s.tech.forestry || 0) * 0.12;
    const metalMult = 1 + (s.tech.metallurgy || 0) * 0.12;

    return {
      food: Math.round((450 + s.buildings.farm * 420) * farmMult),
      wood: Math.round((450 + s.buildings.sawmill * 420) * woodMult),
      iron: Math.round((220 + s.buildings.ironmine * 260) * metalMult),
      gold: Math.round((30 + s.buildings.treasury * 36) * metalMult),
    };
  }

  function getHarvestCap(bId, s = state) {
    const lvl = s.buildings[bId] || 1;
    if (bId === "treasury") return 45 + lvl * 45;
    if (bId === "ironmine") return 260 + lvl * 280;
    return 480 + lvl * 520;
  }

  function getWarehouseCap(s = state) {
    const k = s.buildings.keep || 1;
    return {
      food: 45000 + k * 25000,
      wood: 45000 + k * 25000,
      iron: 25000 + k * 15000,
      gold: 999999,
    };
  }

  function getUpgradeCost(bId, nextLvl) {
    const keepScale = bId === "keep" ? 1.55 : bId === "academy" || bId === "wall" ? 1.25 : 1.0;
    const mult = Math.pow(1.48, nextLvl - 2) * keepScale;
    return {
      food: Math.round(480 * mult),
      wood: Math.round(520 * mult),
      iron: nextLvl >= 2 ? Math.round(210 * mult) : 0,
    };
  }

  function getUpgradeDurationSec(bId, nextLvl) {
    const base = bId === "keep" ? 9 : 6;
    const raw = Math.min(30, base + (nextLvl - 2) * 2.2);
    const masonryBonus = 1 - (state.tech.masonry || 0) * 0.08;
    return Math.max(5, Math.round(raw * masonryBonus));
  }

  function getInstantGoldCost(remainSec) {
    if (remainSec <= FREE_FINISH_SEC) return 0;
    return Math.max(5, Math.ceil(remainSec * 1.1));
  }

  function getTrainBatchCap(buildingId, s = state) {
    const lvl = s.buildings[buildingId] || 1;
    const bonus = 1 + (s.tech.conscription || 0) * 0.15;
    return Math.round((30 + lvl * 18) * bonus);
  }

  function getTrainDurationSec(qty, tier) {
    const raw = 5 + tier * 2 + Math.floor(qty / 12);
    const techBonus = 1 - (state.tech.conscription || 0) * 0.08;
    return Math.max(5, Math.min(22, Math.round(raw * techBonus)));
  }

  function getTechCost(techId, nextLvl) {
    const def = TECH_BY_ID[techId];
    const mult = Math.pow(1.55, nextLvl - 1);
    return {
      food: Math.round(def.baseCost.food * mult),
      wood: Math.round(def.baseCost.wood * mult),
      iron: Math.round(def.baseCost.iron * mult),
    };
  }

  function getTechDurationSec(nextLvl) {
    return Math.min(24, 6 + (nextLvl - 1) * 4);
  }

  function getHospitalCap(s = state) {
    const base = 200 + (s.buildings.hospital || 1) * 160;
    const bonus = 1 + (s.tech.triage || 0) * 0.2;
    return Math.round(base * bonus);
  }

  function getTotalTroops(s = state) {
    return Object.values(s.troops).reduce((sum, v) => sum + (v || 0), 0);
  }

  function getTotalWounded(s = state) {
    return Object.values(s.wounded).reduce((sum, v) => sum + (v || 0), 0);
  }

  function getMarchCap(s = state) {
    return 120 + (s.buildings.keep || 1) * 85;
  }

  function getMaxMarches(s = state) {
    return s.buildings.keep >= 4 ? 3 : s.buildings.keep >= 2 ? 2 : 1;
  }

  function calcPower(s = state) {
    let bPower = 0;
    for (const [id, lvl] of Object.entries(s.buildings)) {
      const weight = id === "keep" ? 260 : id === "wall" || id === "academy" ? 150 : 105;
      bPower += lvl * weight + (lvl - 1) * 45;
    }
    let tPower = 0;
    for (const [tId, cnt] of Object.entries(s.troops)) {
      const def = TROOP_BY_ID[tId];
      if (def && cnt > 0) tPower += def.power * cnt;
    }
    let rPower = 0;
    for (const lvl of Object.values(s.tech)) {
      rPower += (lvl || 0) * 180;
    }
    return {
      buildings: bPower,
      troops: tPower,
      tech: rPower,
      total: bPower + tPower + rPower,
    };
  }

  function calcLordLevel(s = state) {
    const total = calcPower(s).total;
    return Math.max(1, Math.min(50, Math.floor(Math.sqrt(total / 350))));
  }

  function hasRes(cost) {
    return (
      state.resources.food >= (cost.food || 0) &&
      state.resources.wood >= (cost.wood || 0) &&
      state.resources.iron >= (cost.iron || 0) &&
      state.resources.gold >= (cost.gold || 0)
    );
  }

  function spendRes(cost) {
    if (!hasRes(cost)) return false;
    state.resources.food -= cost.food || 0;
    state.resources.wood -= cost.wood || 0;
    state.resources.iron -= cost.iron || 0;
    state.resources.gold -= cost.gold || 0;
    return true;
  }

  function addResources(gains) {
    const cap = getWarehouseCap();
    for (const k of ["food", "wood", "iron", "gold"]) {
      if (gains[k]) {
        state.resources[k] = Math.min(cap[k], state.resources[k] + gains[k]);
      }
    }
  }

  // ===== SAVE / LOAD / OFFLINE CATCHUP =====
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      const base = createDefaultState();
      const pw = parsed.world || {};
      const merged = {
        ...base,
        ...parsed,
        version: 2,
        resources: { ...base.resources, ...(parsed.resources || {}) },
        pendingHarvest: { ...base.pendingHarvest, ...(parsed.pendingHarvest || {}) },
        buildings: { ...base.buildings, ...(parsed.buildings || {}) },
        troops: { ...base.troops, ...(parsed.troops || {}) },
        wounded: { ...(parsed.wounded || {}) },
        tech: { ...base.tech, ...(parsed.tech || {}) },
        bag: { ...base.bag, ...(parsed.bag || {}) },
        queues: { ...base.queues, ...(parsed.queues || {}) },
        stats: { ...base.stats, ...(parsed.stats || {}) },
        world: {
          ...base.world,
          ...pw,
          tiles: Array.isArray(pw.tiles) ? pw.tiles : [],
          marches: Array.isArray(pw.marches) ? pw.marches : [],
          incomingRaids: Array.isArray(pw.incomingRaids) ? pw.incomingRaids : [],
          scoutedIds: pw.scoutedIds && typeof pw.scoutedIds === "object" ? pw.scoutedIds : {},
          conqueredIds: Array.isArray(pw.conqueredIds) ? pw.conqueredIds : [],
        },
        claimedQuests: Array.isArray(parsed.claimedQuests) ? parsed.claimedQuests : [],
        mail: Array.isArray(parsed.mail) && parsed.mail.length ? parsed.mail : base.mail,
      };
      if (!pw.part2GiftGranted) {
        merged.world.part2GiftGranted = true;
        if ((merged.bag.sp_march_50 || 0) < 4) merged.bag.sp_march_50 = 4;
        if (!merged.mail.some((m) => m.id === "m_part2_live")) {
          merged.mail.unshift(base.mail.find((m) => m.id === "m_part2_live"));
        }
      }
      catchUpOffline(merged);
      return merged;
    } catch {
      return createDefaultState();
    }
  }

  function saveState() {
    state.lastTickAt = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }

  function addMail(entry) {
    const id = entry.id || `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    state.mail.unshift({ read: false, type: "system", time: "الآن", ...entry, id });
    if (state.mail.length > 40) state.mail.length = 40;
    saveState();
    syncAllUI();
  }

  function catchUpOffline(s) {
    const now = Date.now();
    const elapsedSec = Math.min(86400, Math.max(0, (now - (s.lastTickAt || now)) / 1000));
    if (elapsedSec > 1) {
      const rates = getHourlyRates(s);
      const hrs = elapsedSec / 3600;
      const cap = getWarehouseCap(s);
      // Passive fraction goes directly, rest fills harvest orbs
      s.resources.food = Math.min(cap.food, s.resources.food + rates.food * hrs * 0.45);
      s.resources.wood = Math.min(cap.wood, s.resources.wood + rates.wood * hrs * 0.45);
      s.resources.iron = Math.min(cap.iron, s.resources.iron + rates.iron * hrs * 0.45);
      s.resources.gold = Math.min(cap.gold, s.resources.gold + rates.gold * hrs * 0.45);

      s.pendingHarvest.farm = Math.min(getHarvestCap("farm", s), s.pendingHarvest.farm + rates.food * hrs * 0.55);
      s.pendingHarvest.sawmill = Math.min(getHarvestCap("sawmill", s), s.pendingHarvest.sawmill + rates.wood * hrs * 0.55);
      s.pendingHarvest.ironmine = Math.min(getHarvestCap("ironmine", s), s.pendingHarvest.ironmine + rates.iron * hrs * 0.55);
      s.pendingHarvest.treasury = Math.min(getHarvestCap("treasury", s), s.pendingHarvest.treasury + rates.gold * hrs * 0.55);
    }
    // Resolve completed offline queues silently
    if (s.queues.build && now >= s.queues.build.endAt) {
      s.buildings[s.queues.build.id] = s.queues.build.targetLvl;
      s.stats.upgradesDone += 1;
      s.queues.build = null;
    }
    if (s.queues.train && now >= s.queues.train.endAt) {
      const q = s.queues.train;
      s.troops[q.troopId] = (s.troops[q.troopId] || 0) + q.qty;
      s.stats.trainedTotal += q.qty;
      s.queues.train = null;
    }
    if (s.queues.research && now >= s.queues.research.endAt) {
      const q = s.queues.research;
      s.tech[q.techId] = q.targetLvl;
      s.queues.research = null;
    }
    if (s.queues.heal && now >= s.queues.heal.endAt) {
      const q = s.queues.heal;
      for (const [tid, qty] of Object.entries(q.units)) {
        s.troops[tid] = (s.troops[tid] || 0) + qty;
      }
      s.stats.healedCount += q.count;
      s.queues.heal = null;
    }
    s.lastTickAt = now;
  }

  // ===== ACTIONS & QUEUE RESOLUTION =====
  function processQueues(now = Date.now()) {
    let changed = false;

    if (state.queues.build && now >= state.queues.build.endAt) {
      const q = state.queues.build;
      state.buildings[q.id] = q.targetLvl;
      state.stats.upgradesDone += 1;
      state.queues.build = null;
      const b = BUILDINGS[q.id];
      showToast(`اكتملت ترقية ${b.name} إلى المستوى ${q.targetLvl}`);
      spawnSparkles(b.x, b.y, "#fde047");
      spawnFloatGain(b.x, b.y - 6, `مستوى ${q.targetLvl}!`, "#4ade80");
      changed = true;
    }

    if (state.queues.train && now >= state.queues.train.endAt) {
      const q = state.queues.train;
      state.troops[q.troopId] = (state.troops[q.troopId] || 0) + q.qty;
      state.stats.trainedTotal += q.qty;
      state.queues.train = null;
      const t = TROOP_BY_ID[q.troopId];
      const b = BUILDINGS[q.buildingId];
      showToast(`انضم ${fmtFull(q.qty)} ${t.name} إلى صفوف الجيش`);
      if (b) {
        spawnSparkles(b.x, b.y, "#60a5fa");
        spawnFloatGain(b.x, b.y - 5, `+${q.qty} ${t.name}`, "#93c5fd");
      }
      changed = true;
    }

    if (state.queues.research && now >= state.queues.research.endAt) {
      const q = state.queues.research;
      state.tech[q.techId] = q.targetLvl;
      state.queues.research = null;
      const tech = TECH_BY_ID[q.techId];
      const ac = BUILDINGS.academy;
      showToast(`اكتمل بحث ${tech.name} (مستوى ${q.targetLvl})`);
      spawnSparkles(ac.x, ac.y, "#c084fc");
      spawnFloatGain(ac.x, ac.y - 5, `${tech.name} Lv.${q.targetLvl}`, "#e9d5ff");
      changed = true;
    }

    if (state.queues.heal && now >= state.queues.heal.endAt) {
      const q = state.queues.heal;
      for (const [tid, qty] of Object.entries(q.units)) {
        state.troops[tid] = (state.troops[tid] || 0) + qty;
      }
      state.stats.healedCount += q.count;
      state.queues.heal = null;
      const h = BUILDINGS.hospital;
      showToast(`تماثل ${fmtFull(q.count)} جندياً للشفاء التام`);
      spawnSparkles(h.x, h.y, "#4ade80");
      changed = true;
    }

    if (changed) {
      saveState();
      syncAllUI();
      refreshActiveModal();
    }
  }

  function startBuildUpgrade(bId) {
    const b = BUILDINGS[bId];
    const cur = state.buildings[bId] || 1;
    if (cur >= b.maxLvl) return;
    if (state.queues.build) {
      showToast("طابور البناء مشغول حالياً — استخدم تسريعاً أو انتظر انتهاء البناء");
      return;
    }
    const nextLvl = cur + 1;
    if (bId !== "keep" && nextLvl > state.buildings.keep) {
      showToast(`يتطلب القلعة الملكية مستوى ${nextLvl} أولاً`);
      return;
    }
    const cost = getUpgradeCost(bId, nextLvl);
    if (!spendRes(cost)) {
      showToast("الموارد غير كافية لإجراء الترقية");
      return;
    }
    const sec = getUpgradeDurationSec(bId, nextLvl);
    const now = Date.now();
    state.queues.build = {
      id: bId,
      targetLvl: nextLvl,
      startedAt: now,
      endAt: now + sec * 1000,
      totalMs: sec * 1000,
    };
    saveState();
    hideRadialMenu();
    syncAllUI();
    showToast(`بدأت ترقية ${b.name} إلى المستوى ${nextLvl}`);
    if (activeModal) openBuildingModal(bId);
  }

  function finishQueueWithGoldOrFree(qType) {
    const q = state.queues[qType];
    if (!q) return;
    const remSec = Math.max(0, (q.endAt - Date.now()) / 1000);
    const goldCost = getInstantGoldCost(remSec);
    if (goldCost > 0) {
      if (state.resources.gold < goldCost) {
        showToast("رصيد الذهب غير كافٍ للإنهاء الفوري");
        return;
      }
      state.resources.gold -= goldCost;
    }
    q.endAt = Date.now();
    processQueues(Date.now());
  }

  function applySpeedupItem(itemId, qType) {
    const item = ITEM_DEFS[itemId];
    const q = state.queues[qType];
    if (!item || item.cat !== "speedup" || !q || (state.bag[itemId] || 0) <= 0) return;
    state.bag[itemId] -= 1;
    q.endAt -= item.sec * 1000;
    showToast(`تم تطبيق ${item.name}`);
    processQueues(Date.now());
    saveState();
    syncAllUI();
    refreshActiveModal();
  }

  function harvestBuilding(bId, silent = false) {
    const b = BUILDINGS[bId];
    if (!b || !b.produces) return;
    const raw = Math.floor(state.pendingHarvest[bId] || 0);
    if (raw <= 0) {
      if (!silent) showToast(`لا توجد موارد جاهزة للحصاد في ${b.name} بعد`);
      return;
    }
    state.pendingHarvest[bId] = 0;
    addResources({ [b.produces]: raw });
    state.stats.harvestClicks += 1;
    saveState();
    spawnSparkles(b.x, b.y, RES_META[b.produces].color);
    spawnFloatGain(b.x, b.y - 6, `+${fmtFull(raw)} ${RES_META[b.produces].name}`, RES_META[b.produces].color);
    syncAllUI();
  }

  function startTroopTraining(tId, qty) {
    const t = TROOP_BY_ID[tId];
    if (!t || qty <= 0) return;
    if (state.queues.train) {
      showToast("التدريب جارٍ بالفعل في الثكنات");
      return;
    }
    if ((state.buildings[t.buildingId] || 1) < t.reqLvl) {
      showToast(`يتطلب ${BUILDINGS[t.buildingId].name} مستوى ${t.reqLvl}`);
      return;
    }
    const cost = {
      food: t.food * qty,
      wood: t.wood * qty,
      iron: t.iron * qty,
    };
    if (!spendRes(cost)) {
      showToast("الموارد غير كافية لتدريب هذا العدد");
      return;
    }
    const sec = getTrainDurationSec(qty, t.tier);
    const now = Date.now();
    state.queues.train = {
      troopId: tId,
      buildingId: t.buildingId,
      qty,
      startedAt: now,
      endAt: now + sec * 1000,
      totalMs: sec * 1000,
    };
    saveState();
    hideRadialMenu();
    syncAllUI();
    showToast(`بدأ تدريب ${fmtFull(qty)} ${t.name}`);
    openTrainModal(t.buildingId, t.tier - 1);
  }

  function startResearch(techId) {
    const def = TECH_BY_ID[techId];
    const cur = state.tech[techId] || 0;
    if (!def || cur >= def.maxLvl) return;
    if (state.queues.research) {
      showToast("الأكاديمية مشغولة ببحث آخر حالياً");
      return;
    }
    const nextLvl = cur + 1;
    if (nextLvl > state.buildings.academy) {
      showToast(`يتطلب الأكاديمية الملكية مستوى ${nextLvl}`);
      return;
    }
    const cost = getTechCost(techId, nextLvl);
    if (!spendRes(cost)) {
      showToast("الموارد غير كافية لبدء البحث");
      return;
    }
    const sec = getTechDurationSec(nextLvl);
    const now = Date.now();
    state.queues.research = {
      techId,
      targetLvl: nextLvl,
      startedAt: now,
      endAt: now + sec * 1000,
      totalMs: sec * 1000,
    };
    saveState();
    syncAllUI();
    showToast(`بدأ البحث في ${def.name}`);
    openAcademyModal(def.branch);
  }

  function startHealAll() {
    if (state.queues.heal) {
      showToast("العلاج جارٍ في المستشفى الميداني");
      return;
    }
    const entries = Object.entries(state.wounded).filter(([, c]) => c > 0);
    if (!entries.length) return;
    let total = 0;
    let food = 0;
    let wood = 0;
    const units = {};
    for (const [tid, qty] of entries) {
      units[tid] = qty;
      total += qty;
      const t = TROOP_BY_ID[tid];
      food += Math.round((t ? t.food : 20) * qty * 0.35);
      wood += Math.round((t ? t.wood : 12) * qty * 0.25);
    }
    if (!spendRes({ food, wood })) {
      showToast("الموارد غير كافية لعلاج الجرحى");
      return;
    }
    state.wounded = {};
    const triageMult = 1 - (state.tech.triage || 0) * 0.1;
    const sec = Math.max(4, Math.min(12, Math.round((4 + total * 0.1) * triageMult)));
    const now = Date.now();
    state.queues.heal = {
      units,
      count: total,
      startedAt: now,
      endAt: now + sec * 1000,
      totalMs: sec * 1000,
    };
    saveState();
    syncAllUI();
    showToast(`بدأت معالجة ${fmtFull(total)} من الجرحى`);
    openArmyModal("hospital");
  }

  function useBagItem(itemId) {
    const def = ITEM_DEFS[itemId];
    if (!def || (state.bag[itemId] || 0) <= 0) return;

    if (def.cat === "resource") {
      state.bag[itemId] -= 1;
      addResources({ [def.res]: def.amount });
      saveState();
      syncAllUI();
      showToast(`تمت إضافة ${fmtFull(def.amount)} ${RES_META[def.res].name}`);
      refreshActiveModal();
      return;
    }
    if (def.cat === "boost") {
      state.bag[itemId] -= 1;
      const base = Math.max(Date.now(), state.shieldUntil || 0);
      state.shieldUntil = base + def.hours * 3600 * 1000;
      saveState();
      syncAllUI();
      showToast(`تم تفعيل درع السلام لمدة ${def.hours} ساعات إضافية`);
      refreshActiveModal();
      return;
    }
    if (def.cat === "speedup") {
      const running = ["build", "train", "research", "heal"].filter((k) => Boolean(state.queues[k]));
      if (!running.length) {
        showToast("لا يوجد بناء أو تدريب أو بحث نشط لتسريعه");
        return;
      }
      applySpeedupItem(itemId, running[0]);
      refreshActiveModal();
      return;
    }
    if (def.cat === "march_speedup") {
      if (window.SOK_WORLD?.applyMarchSpeedupItem?.(itemId)) {
        refreshActiveModal();
      } else {
        showToast("لا توجد مسيرة متحركة على خريطة المملكة لتسريعها");
      }
    }
  }

  function claimQuest(questId) {
    const q = QUESTS.find((x) => x.id === questId);
    if (!q || state.claimedQuests.includes(questId) || !q.check(state)) return;
    state.claimedQuests.push(questId);
    addResources(q.reward);
    if (q.reward.item) {
      state.bag[q.reward.item] = (state.bag[q.reward.item] || 0) + 1;
    }
    saveState();
    syncAllUI();
    showToast(`تم استلام مكافأة: ${q.title}`);
    if (activeModal && activeModal.type === "quests") openQuestsModal();
  }

  // ===== CASTLE CAMERA & GESTURES =====
  function clampCam() {
    const vw = dom.viewport.clientWidth || window.innerWidth;
    const vh = dom.viewport.clientHeight || window.innerHeight;
    cam.minScale = Math.max(vw / WORLD_W, vh / WORLD_H, 0.72);
    cam.maxScale = Math.max(1.85, cam.minScale * 1.8);
    cam.scale = Math.max(cam.minScale, Math.min(cam.maxScale, cam.scale));

    const scaledW = WORLD_W * cam.scale;
    const scaledH = WORLD_H * cam.scale;

    if (scaledW <= vw) {
      cam.x = (vw - scaledW) / 2;
    } else {
      const minX = vw - scaledW;
      cam.x = Math.max(minX, Math.min(0, cam.x));
    }

    if (scaledH <= vh) {
      cam.y = (vh - scaledH) / 2;
    } else {
      const minY = vh - scaledH;
      cam.y = Math.max(minY, Math.min(0, cam.y));
    }
  }

  function applyCamTransform(smooth = false) {
    clampCam();
    dom.world.style.transition = smooth ? "transform 0.34s cubic-bezier(0.22, 1, 0.36, 1)" : "none";
    dom.world.style.transform = `translate3d(${cam.x}px, ${cam.y}px, 0) scale(${cam.scale})`;
  }

  function centerCameraOnPct(pctX, pctY, targetScale = null, smooth = true) {
    const vw = dom.viewport.clientWidth || window.innerWidth;
    const vh = dom.viewport.clientHeight || window.innerHeight;
    if (targetScale !== null) {
      cam.scale = targetScale;
    }
    clampCam();
    cam.x = vw / 2 - (pctX / 100) * WORLD_W * cam.scale;
    cam.y = vh / 2 - (pctY / 100) * WORLD_H * cam.scale;
    applyCamTransform(smooth);
  }

  function recenterCastle() {
    const vw = dom.viewport.clientWidth || window.innerWidth;
    const vh = dom.viewport.clientHeight || window.innerHeight;
    const ideal = Math.max(vw / WORLD_W, vh / WORLD_H, vw < 500 ? 0.92 : 1.0);
    centerCameraOnPct(50, 36, Math.min(1.25, ideal), true);
  }

  function focusBuilding(bId, openMenuAfter = true) {
    const b = BUILDINGS[bId];
    if (!b) return;
    closeModal();
    centerCameraOnPct(b.x, b.y, Math.max(cam.scale, 1.08), true);
    if (openMenuAfter) {
      setTimeout(() => selectBuilding(bId), 200);
    }
  }

  function setupCameraControls() {
    let dragging = false;
    let moved = 0;
    let startX = 0;
    let startY = 0;
    let startCamX = 0;
    let startCamY = 0;
    let pinchDist0 = 0;
    let pinchScale0 = 1;
    let pinchMidX = 0;
    let pinchMidY = 0;
    let lastTouchEndAt = 0;

    dom.viewport.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      if (Date.now() - lastTouchEndAt < 600) return;
      if (e.target.closest(".radial-btn, .harvest-orb")) return;
      dragging = true;
      moved = 0;
      startX = e.clientX;
      startY = e.clientY;
      startCamX = cam.x;
      startCamY = cam.y;
    });

    window.addEventListener("mousemove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      moved = Math.hypot(dx, dy);
      if (moved > 4) {
        cam.x = startCamX + dx;
        cam.y = startCamY + dy;
        applyCamTransform(false);
      }
    });

    window.addEventListener("mouseup", (e) => {
      if (!dragging) return;
      dragging = false;
      if (Date.now() - lastTouchEndAt < 600) return;
      if (moved < 8) {
        handleWorldTap(e.target);
      }
    });

    dom.viewport.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const rect = dom.viewport.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const wx = (px - cam.x) / cam.scale;
        const wy = (py - cam.y) / cam.scale;
        const factor = e.deltaY < 0 ? 1.1 : 0.91;
        cam.scale *= factor;
        clampCam();
        cam.x = px - wx * cam.scale;
        cam.y = py - wy * cam.scale;
        applyCamTransform(false);
      },
      { passive: false }
    );

    dom.viewport.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches.length === 1) {
          if (e.target.closest(".radial-btn, .harvest-orb")) return;
          dragging = true;
          moved = 0;
          startX = e.touches[0].clientX;
          startY = e.touches[0].clientY;
          startCamX = cam.x;
          startCamY = cam.y;
        } else if (e.touches.length === 2) {
          dragging = false;
          const t0 = e.touches[0];
          const t1 = e.touches[1];
          pinchDist0 = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
          pinchScale0 = cam.scale;
          pinchMidX = (t0.clientX + t1.clientX) / 2;
          pinchMidY = (t0.clientY + t1.clientY) / 2;
        }
      },
      { passive: true }
    );

    dom.viewport.addEventListener(
      "touchmove",
      (e) => {
        if (e.touches.length === 1 && dragging) {
          const dx = e.touches[0].clientX - startX;
          const dy = e.touches[0].clientY - startY;
          moved = Math.hypot(dx, dy);
          if (moved > 4) {
            cam.x = startCamX + dx;
            cam.y = startCamY + dy;
            applyCamTransform(false);
          }
        } else if (e.touches.length === 2 && pinchDist0 > 0) {
          e.preventDefault();
          const t0 = e.touches[0];
          const t1 = e.touches[1];
          const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
          const wx = (pinchMidX - cam.x) / cam.scale;
          const wy = (pinchMidY - cam.y) / cam.scale;
          cam.scale = pinchScale0 * (dist / pinchDist0);
          clampCam();
          cam.x = pinchMidX - wx * cam.scale;
          cam.y = pinchMidY - wy * cam.scale;
          applyCamTransform(false);
        }
      },
      { passive: false }
    );

    dom.viewport.addEventListener("touchend", (e) => {
      if (e.touches.length === 0) {
        lastTouchEndAt = Date.now();
        if (dragging) {
          dragging = false;
          if (moved < 9) {
            handleWorldTap(e.target);
          }
        }
      }
    });

    window.addEventListener("resize", () => applyCamTransform(false));
  }

  function handleWorldTap(target) {
    const radialBtn = target.closest(".radial-btn, .harvest-orb");
    if (radialBtn) return;

    const bNode = target.closest(".building-node");
    if (bNode) {
      const bId = bNode.dataset.buildingId;
      if (bId === selectedBuildingId) {
        openBuildingModal(bId);
      } else {
        selectBuilding(bId);
      }
      return;
    }
    hideRadialMenu();
  }

  // ===== BUILDING NODES & RADIAL MENU =====
  function getBuildingTier(lvl) {
    if (lvl >= 10) return 4;
    if (lvl >= 6) return 3;
    if (lvl >= 3) return 2;
    return 1;
  }

  function getBuildingSprite(bId, lvl) {
    if (bId === "keep") {
      if (lvl >= 6) return "./assets/wm_citadel.webp";
      if (lvl >= 3) return "./assets/keep_t2.webp";
      return "./assets/keep.webp";
    }
    return BUILDINGS[bId].sprite;
  }

  function getBuildingWidthPct(b, tier) {
    if (b.id === "keep") {
      return tier >= 3 ? 24.4 : tier === 2 ? 23.2 : b.w;
    }
    return b.w;
  }

  function initBuildingNodes() {
    dom.buildingsLayer.innerHTML = "";
    for (const b of BUILDING_ORDER) {
      const lvl = state.buildings[b.id] || 1;
      const tier = getBuildingTier(lvl);
      const initSprite = getBuildingSprite(b.id, lvl);
      const node = document.createElement("div");
      node.className = "building-node";
      node.id = `bnode-${b.id}`;
      node.dataset.buildingId = b.id;
      node.dataset.tier = String(tier);
      node.style.left = `${b.x}%`;
      node.style.top = `${b.y}%`;
      node.style.width = `${getBuildingWidthPct(b, tier)}%`;
      node.style.zIndex = String(Math.round(b.y * 10));

      node.innerHTML = `
        <div class="building-shadow"></div>
        <img class="building-sprite" src="${initSprite}" data-src-path="${initSprite}" alt="${b.name}" draggable="false" />
        <div class="building-plaque">
          <span class="plaque-name">${b.name}</span>
          <span class="plaque-lvl" id="plaque-lvl-${b.id}">${lvl}</span>
        </div>
        <div class="upgrade-badge hidden" id="upg-badge-${b.id}">
          <svg class="upgrade-hammer-anim"><use href="#ico-hammer" /></svg>
          <span class="upgrade-mini-time" id="upg-time-${b.id}">00:00</span>
          <div class="upg-bar"><div class="upg-bar-fill" id="upg-fill-${b.id}"></div></div>
        </div>
        ${
          b.produces
            ? `<button class="harvest-orb hidden" id="orb-${b.id}" data-harvest-id="${b.id}" type="button">
                 ${svgIcon(RES_META[b.produces].ico, "")}
                 <span id="orb-val-${b.id}">0</span>
               </button>`
            : ""
        }
      `;
      dom.buildingsLayer.appendChild(node);
    }
  }

  function updateBuildingNodesUI() {
    const qBuild = state.queues.build;
    const qTrain = state.queues.train;
    const now = Date.now();
    for (const b of BUILDING_ORDER) {
      const node = $(`bnode-${b.id}`);
      const lvlEl = $(`plaque-lvl-${b.id}`);
      const upgEl = $(`upg-badge-${b.id}`);
      const upgTimeEl = $(`upg-time-${b.id}`);
      const upgFillEl = $(`upg-fill-${b.id}`);
      if (!node || !lvlEl) continue;

      const lvl = state.buildings[b.id] || 1;
      const tier = getBuildingTier(lvl);
      lvlEl.textContent = String(lvl);
      node.dataset.tier = String(tier);
      node.style.width = `${getBuildingWidthPct(b, tier)}%`;

      const img = node.querySelector(".building-sprite");
      const nextSprite = getBuildingSprite(b.id, lvl);
      if (img && img.dataset.srcPath !== nextSprite) {
        img.dataset.srcPath = nextSprite;
        img.src = nextSprite;
      }

      node.classList.toggle("selected", selectedBuildingId === b.id);

      const isUpgrading = qBuild && qBuild.id === b.id;
      node.classList.toggle("upgrading", Boolean(isUpgrading));
      node.classList.toggle("training", Boolean(qTrain && qTrain.buildingId === b.id));

      if (upgEl && upgTimeEl) {
        upgEl.classList.toggle("hidden", !isUpgrading);
        if (isUpgrading) {
          const rem = Math.max(0, (qBuild.endAt - now) / 1000);
          upgTimeEl.textContent = rem <= FREE_FINISH_SEC ? "مجاني!" : fmtTime(rem);
          if (upgFillEl) {
            const pct = Math.min(100, Math.max(4, ((now - qBuild.startedAt) / Math.max(1, qBuild.totalMs)) * 100));
            upgFillEl.style.width = `${pct.toFixed(1)}%`;
          }
        }
      }

      if (b.produces) {
        const orb = $(`orb-${b.id}`);
        const orbVal = $(`orb-val-${b.id}`);
        if (orb && orbVal) {
          const amt = Math.floor(state.pendingHarvest[b.id] || 0);
          const threshold = b.produces === "gold" ? 8 : 25;
          orb.classList.toggle("hidden", amt < threshold);
          orbVal.textContent = fmtNum(amt);
        }
      }
    }
  }

  function selectBuilding(bId) {
    selectedBuildingId = bId;
    updateBuildingNodesUI();
    showRadialMenu(bId);
  }

  function hideRadialMenu() {
    selectedBuildingId = null;
    dom.radialMenu.classList.add("hidden");
    dom.radialMenu.innerHTML = "";
    updateBuildingNodesUI();
  }

  function showRadialMenu(bId) {
    const b = BUILDINGS[bId];
    if (!b) return;
    const actions = [
      { key: "info", label: "تفاصيل", ico: "ico-info", onClick: () => openBuildingModal(bId) },
      { key: "upgrade", label: "ترقية", ico: "ico-hammer", onClick: () => openBuildingModal(bId) },
    ];

    if (b.troopCat) {
      actions.push({ key: "train", label: "تدريب", ico: "ico-army", onClick: () => openTrainModal(bId) });
    } else if (bId === "academy") {
      actions.push({ key: "tech", label: "أبحاث", ico: "ico-research", onClick: () => openAcademyModal() });
    } else if (bId === "hospital") {
      actions.push({ key: "heal", label: "علاج", ico: "ico-shield", onClick: () => openArmyModal("hospital") });
    } else if (b.produces) {
      actions.push({
        key: "collect",
        label: "حصاد",
        ico: RES_META[b.produces].ico,
        onClick: () => {
          harvestBuilding(bId);
          hideRadialMenu();
        },
      });
    } else if (bId === "wall") {
      actions.push({ key: "def", label: "الدفاع", ico: "ico-shield", onClick: () => openBuildingModal("wall") });
    } else if (bId === "keep") {
      actions.push({ key: "army", label: "القوات", ico: "ico-army", onClick: () => openArmyModal("army") });
    }

    dom.radialMenu.style.left = `${b.x}%`;
    dom.radialMenu.style.top = `${b.y}%`;
    dom.radialMenu.innerHTML = `<div class="radial-ring"></div>`;

    let angles;
    if (actions.length === 3) {
      angles = b.y >= 60 ? [-148, -90, -32] : b.x >= 80 ? [170, 128, 86] : [148, 90, 32];
    } else {
      angles = b.y >= 60 ? [-125, -55] : b.x >= 80 ? [155, 105] : [125, 55];
    }
    const radius = 82;
    const center = 98;

    actions.forEach((act, idx) => {
      const rad = (angles[idx] * Math.PI) / 180;
      const bx = center + Math.cos(rad) * radius;
      const by = center + Math.sin(rad) * radius;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "radial-btn";
      btn.style.left = `${bx}px`;
      btn.style.top = `${by}px`;
      btn.innerHTML = `${svgIcon(act.ico, "")}<span>${act.label}</span>`;
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        act.onClick();
      });
      dom.radialMenu.appendChild(btn);
    });

    dom.radialMenu.classList.remove("hidden");
  }

  let lastQueueKey = "";
  let lastPinnedKey = "";

  // ===== HUD, QUEUES & PINNED QUEST SYNC =====
  function syncAllUI() {
    const rates = getHourlyRates();
    const power = calcPower();
    const lordLvl = calcLordLevel();

    dom.hudLordLevel.textContent = String(lordLvl);
    dom.hudLordName.textContent = state.lordName;
    dom.hudPower.textContent = fmtFull(power.total);

    const shieldRem = Math.max(0, Math.floor((state.shieldUntil - Date.now()) / 1000));
    if (shieldRem > 0) {
      dom.hudShieldText.textContent = `درع: ${fmtTime(shieldRem)}`;
    } else {
      dom.hudShieldText.textContent = "درع: غير مفعّل";
    }

    dom.resFood.textContent = fmtNum(state.resources.food);
    dom.resWood.textContent = fmtNum(state.resources.wood);
    dom.resIron.textContent = fmtNum(state.resources.iron);
    dom.resGold.textContent = fmtNum(state.resources.gold);

    renderQueuesStack();
    renderPinnedQuest();
    updateBadges();
    updateBuildingNodesUI();

    if (openPopoverRes) renderResPopover(openPopoverRes, rates, true);
  }

  function renderQueuesStack() {
    const now = Date.now();
    const list = [];

    if (state.queues.build) {
      const q = state.queues.build;
      list.push({
        type: "build",
        title: `ترقية ${BUILDINGS[q.id].name} (${q.targetLvl})`,
        ico: "ico-hammer",
        q,
      });
    }
    if (state.queues.train) {
      const q = state.queues.train;
      list.push({
        type: "train",
        title: `تدريب ${q.qty} ${TROOP_BY_ID[q.troopId].name}`,
        ico: "ico-army",
        q,
      });
    }
    if (state.queues.research) {
      const q = state.queues.research;
      list.push({
        type: "research",
        title: `بحث ${TECH_BY_ID[q.techId].name}`,
        ico: "ico-research",
        q,
      });
    }
    if (state.queues.heal) {
      const q = state.queues.heal;
      list.push({
        type: "heal",
        title: `علاج ${q.count} جريح`,
        ico: "ico-shield",
        q,
      });
    }

    const worldQueues = window.SOK_WORLD?.getQueueItems?.(now) || [];
    for (const wq of worldQueues) {
      list.push(wq);
    }

    const qKey = list.map((i) => `${i.type}:${i.qId || ""}:${i.title}:${i.extraClass || ""}`).join("|");
    if (qKey !== lastQueueKey) {
      lastQueueKey = qKey;
      dom.queueStack.innerHTML = list
        .map((item) => {
          const remSec = Math.max(0, (item.q.endAt - now) / 1000);
          const pct = Math.min(100, Math.max(4, ((item.q.totalMs - remSec * 1000) / Math.max(1, item.q.totalMs)) * 100));
          const isFree = !item.actionLabel && remSec <= FREE_FINISH_SEC;
          const actLabel = item.actionLabel || (isFree ? "مجاني!" : "تسريع");
          return `
            <div class="queue-pill ${item.extraClass || ""}" data-qtype="${item.type}" data-qid="${escapeHtml(item.qId || "")}">
              ${svgIcon(item.ico, "q-ico")}
              <div class="q-info">
                <div class="q-title">${escapeHtml(item.title)}</div>
                <div class="q-prog-wrap"><div class="q-prog-fill" style="width:${pct.toFixed(1)}%"></div></div>
                <div class="q-time">${fmtTime(remSec)}</div>
              </div>
              <button class="q-speed-btn ${isFree ? "free" : ""}" data-qact="${item.type}" data-qid="${escapeHtml(item.qId || "")}" type="button">
                ${escapeHtml(actLabel)}
              </button>
            </div>
          `;
        })
        .join("");
      return;
    }

    for (const item of list) {
      const qIdAttr = item.qId ? `[data-qid="${item.qId}"]` : "";
      const pill = dom.queueStack.querySelector(`.queue-pill[data-qtype="${item.type}"]${qIdAttr}`);
      if (!pill) continue;
      const remSec = Math.max(0, (item.q.endAt - now) / 1000);
      const pct = Math.min(100, Math.max(4, ((item.q.totalMs - remSec * 1000) / Math.max(1, item.q.totalMs)) * 100));
      const isFree = !item.actionLabel && remSec <= FREE_FINISH_SEC;
      const fillEl = pill.querySelector(".q-prog-fill");
      const timeEl = pill.querySelector(".q-time");
      const btnEl = pill.querySelector(".q-speed-btn");
      if (fillEl) fillEl.style.width = `${pct.toFixed(1)}%`;
      if (timeEl) timeEl.textContent = fmtTime(remSec);
      if (btnEl) {
        btnEl.classList.toggle("free", isFree);
        const label = item.actionLabel || (isFree ? "مجاني!" : "تسريع");
        if (btnEl.textContent.trim() !== label) btnEl.textContent = label;
      }
    }
  }

  function renderPinnedQuest() {
    const claimable = QUESTS.find((q) => !state.claimedQuests.includes(q.id) && q.check(state));
    const current = claimable || QUESTS.find((q) => !state.claimedQuests.includes(q.id));
    if (!current) {
      if (lastPinnedKey === "ALL_DONE" && dom.pinnedQuest.firstElementChild) return;
      lastPinnedKey = "ALL_DONE";
      dom.pinnedQuest.innerHTML = `
        <div class="pq-main">
          ${svgIcon("ico-quests", "svg-ico-sm")}
          <span class="pq-text">تم إنجاز كافة مهام التأسيس — قلعتك جاهزة للغزو</span>
        </div>
        <button class="pq-btn" id="pq-act-btn" type="button">المهام</button>
      `;
      $("pq-act-btn").onclick = () => openQuestsModal();
      return;
    }

    const done = current.check(state);
    const key = `${current.id}:${done}`;
    if (key === lastPinnedKey && dom.pinnedQuest.firstElementChild) return;
    lastPinnedKey = key;

    dom.pinnedQuest.innerHTML = `
      <div class="pq-main">
        ${svgIcon("ico-quests", "svg-ico-sm")}
        <span class="pq-text">${escapeHtml(current.title)}</span>
      </div>
      <button class="pq-btn ${done ? "claim" : ""}" id="pq-act-btn" type="button">
        ${done ? "استلام" : "انتقال"}
      </button>
    `;
    $("pq-act-btn").onclick = () => {
      if (done) claimQuest(current.id);
      else current.go();
    };
  }

  function updateBadges() {
    const claimableCount = QUESTS.filter((q) => !state.claimedQuests.includes(q.id) && q.check(state)).length;
    dom.badgeQuests.textContent = String(claimableCount);
    dom.badgeQuests.classList.toggle("hidden", claimableCount === 0);

    const unreadMail = state.mail.filter((m) => !m.read).length;
    dom.badgeMail.textContent = String(unreadMail);
    dom.badgeMail.classList.toggle("hidden", unreadMail === 0);
  }

  function renderResPopover(resKey, rates = getHourlyRates(), liveOnly = false) {
    const meta = RES_META[resKey];
    const cap = getWarehouseCap();
    const rate = rates[resKey] || 0;
    const targetB =
      resKey === "food" ? "farm" : resKey === "wood" ? "sawmill" : resKey === "iron" ? "ironmine" : "treasury";
    const pend = Math.floor(state.pendingHarvest[targetB] || 0);

    if (liveOnly) {
      const rateEl = $("pop-rate");
      const stockEl = $("pop-stock");
      const pendEl = $("pop-pend");
      if (rateEl && stockEl && pendEl) {
        rateEl.textContent = `+${fmtFull(rate)} / ساعة`;
        stockEl.textContent = fmtFull(state.resources[resKey]);
        pendEl.textContent = fmtFull(pend);
        return;
      }
    }

    dom.resPopover.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
        <div style="display:flex;align-items:center;gap:6px;font-weight:900;color:var(--gold-bright);">
          ${svgIcon(meta.ico, "svg-ico-sm")}
          <span>${meta.name}</span>
        </div>
        <span id="pop-rate" style="font-size:12px;color:#93c5fd;">+${fmtFull(rate)} / ساعة</span>
      </div>
      <div class="stat-grid" style="margin-bottom:8px;">
        <div class="stat-box"><span>المخزون:</span><strong id="pop-stock">${fmtFull(state.resources[resKey])}</strong></div>
        <div class="stat-box"><span>جاهز للحصاد:</span><strong id="pop-pend" style="color:#4ade80;">${fmtFull(pend)}</strong></div>
      </div>
      <div style="font-size:11px;color:var(--text-muted);margin-bottom:8px;">
        سعة التخزين القصوى: ${resKey === "gold" ? "غير محدود" : fmtFull(cap[resKey])}
      </div>
      <div class="btn-row">
        <button class="btn-cok btn-green" style="padding:6px 10px;font-size:12px;" id="pop-harvest" type="button">
          حصاد ${BUILDINGS[targetB].name}
        </button>
        <button class="btn-cok btn-gold" style="padding:6px 10px;font-size:12px;" id="pop-bag" type="button">
          الحقيبة
        </button>
      </div>
    `;
    dom.resPopover.classList.remove("hidden");
    $("pop-harvest").onclick = () => {
      harvestBuilding(targetB);
      renderResPopover(resKey, getHourlyRates(), true);
    };
    $("pop-bag").onclick = () => {
      closePopover();
      openBagModal();
    };
  }

  function closePopover() {
    openPopoverRes = null;
    dom.resPopover.classList.add("hidden");
  }

  // ===== MODAL HELPERS =====
  function openModal(title, html, type = "generic", params = {}) {
    activeModal = { type, params };
    closePopover();
    dom.modalTitle.textContent = title;
    dom.modalBody.innerHTML = html;
    dom.modalBackdrop.classList.remove("hidden");
  }

  function closeModal() {
    activeModal = null;
    dom.modalBackdrop.classList.add("hidden");
    dom.modalBody.innerHTML = "";
  }

  function refreshActiveModal() {
    if (!activeModal) return;
    if (activeModal.type === "building") openBuildingModal(activeModal.params.bId);
    else if (activeModal.type === "train") openTrainModal(activeModal.params.bId, activeModal.params.tierIdx);
    else if (activeModal.type === "academy") openAcademyModal(activeModal.params.branch);
    else if (activeModal.type === "army") openArmyModal(activeModal.params.tab);
    else if (activeModal.type === "quests") openQuestsModal();
    else if (activeModal.type === "bag") openBagModal();
    else if (activeModal.type === "mail") openMailModal(activeModal.params?.tab || "all");
    else if (activeModal.type === "shield") openShieldModal();
  }

  function renderCostChips(cost) {
    const items = [
      { key: "food", val: cost.food || 0 },
      { key: "wood", val: cost.wood || 0 },
      { key: "iron", val: cost.iron || 0 },
    ].filter((i) => i.val > 0);
    return `
      <div class="cost-grid">
        ${items
          .map((i) => {
            const ok = state.resources[i.key] >= i.val;
            return `
              <div class="cost-chip ${ok ? "ok" : "bad"}">
                <span style="display:flex;align-items:center;gap:5px;">
                  ${svgIcon(RES_META[i.key].ico, "svg-ico-sm")}
                  ${RES_META[i.key].name}
                </span>
                <span>${fmtFull(i.val)}</span>
              </div>
            `;
          })
          .join("")}
      </div>
    `;
  }

  function renderActiveQueueBlock(qType) {
    const q = state.queues[qType];
    if (!q) return "";
    const remSec = Math.max(0, (q.endAt - Date.now()) / 1000);
    const goldCost = getInstantGoldCost(remSec);
    const isFree = remSec <= FREE_FINISH_SEC;
    const speedups = ["sp_15s", "sp_1m", "sp_5m"].filter((id) => (state.bag[id] || 0) > 0);

    return `
      <div class="list-card" style="flex-direction:column;align-items:stretch;gap:8px;border-color:var(--gold-mid);">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="color:var(--gold-bright);">عملية جارية</strong>
          <strong style="color:#4ade80;" id="modal-live-time">${fmtTime(remSec)}</strong>
        </div>
        <div class="btn-row">
          <button class="btn-cok ${isFree ? "btn-green" : "btn-gold"}" id="m-instant-btn" type="button">
            ${svgIcon(isFree ? "ico-hammer" : "ico-gold", "svg-ico-sm")}
            <span>${isFree ? "إنهاء مجاني الآن" : `إنهاء فوري (${goldCost} ذهب)`}</span>
          </button>
        </div>
        ${
          speedups.length
            ? `<div style="display:flex;flex-wrap:wrap;gap:6px;">
                ${speedups
                  .map(
                    (id) => `
                    <button class="btn-cok btn-slate" style="flex:1;min-width:120px;padding:7px 8px;font-size:11.5px;" data-use-sp="${id}" data-sp-q="${qType}" type="button">
                      ${svgIcon("ico-hourglass", "svg-ico-sm")}
                      <span>${ITEM_DEFS[id].sec >= 60 ? `${ITEM_DEFS[id].sec / 60} د` : `${ITEM_DEFS[id].sec} ث`} (${state.bag[id]})</span>
                    </button>`
                  )
                  .join("")}
              </div>`
            : ""
        }
      </div>
    `;
  }

  function bindActiveQueueBlock(qType) {
    const inst = $("m-instant-btn");
    if (inst) inst.onclick = () => finishQueueWithGoldOrFree(qType);
    dom.modalBody.querySelectorAll("[data-use-sp]").forEach((btn) => {
      btn.onclick = () => applySpeedupItem(btn.dataset.useSp, btn.dataset.spQ);
    });
  }

  // ===== BUILDING MODAL =====
  function openBuildingModal(bId) {
    const b = BUILDINGS[bId];
    if (!b) return;
    const lvl = state.buildings[bId] || 1;
    const nextLvl = lvl + 1;
    const isMax = lvl >= b.maxLvl;
    const reqKeepBlocked = !isMax && bId !== "keep" && nextLvl > state.buildings.keep;
    const cost = isMax ? {} : getUpgradeCost(bId, nextLvl);
    const dur = isMax ? 0 : getUpgradeDurationSec(bId, nextLvl);
    const rates = getHourlyRates();

    let statSummary = "";
    if (b.produces) {
      statSummary = `
        <div class="stat-grid">
          <div class="stat-box"><span>الإنتاج الحالي:</span><strong>+${fmtFull(rates[b.produces])}/س</strong></div>
          <div class="stat-box"><span>جاهز للحصاد:</span><strong style="color:#4ade80;">${fmtFull(state.pendingHarvest[bId] || 0)}</strong></div>
        </div>
      `;
    } else if (b.troopCat) {
      statSummary = `
        <div class="stat-grid">
          <div class="stat-box"><span>سعة التدريب:</span><strong>${getTrainBatchCap(bId)} جندي</strong></div>
          <div class="stat-box"><span>فئة مفتوحة:</span><strong>T${lvl >= 7 ? 4 : lvl >= 5 ? 3 : lvl >= 3 ? 2 : 1}</strong></div>
        </div>
      `;
    } else if (bId === "keep") {
      statSummary = `
        <div class="stat-grid">
          <div class="stat-box"><span>سقف المباني:</span><strong>المستوى ${lvl}</strong></div>
          <div class="stat-box"><span>سعة المسيرة:</span><strong>${fmtFull(getMarchCap())}</strong></div>
        </div>
      `;
    } else if (bId === "wall") {
      statSummary = `
        <div class="stat-grid">
          <div class="stat-box"><span>دفاع السور:</span><strong>${fmtFull(1200 * lvl)}</strong></div>
          <div class="stat-box"><span>حماية المخازن:</span><strong>+${lvl * 6}%</strong></div>
        </div>
      `;
    } else if (bId === "hospital") {
      statSummary = `
        <div class="stat-grid">
          <div class="stat-box"><span>سعة الجرحى:</span><strong>${fmtFull(getHospitalCap())}</strong></div>
          <div class="stat-box"><span>المصابون حالياً:</span><strong style="color:#fca5a5;">${getTotalWounded()}</strong></div>
        </div>
      `;
    } else if (bId === "academy") {
      const totalTech = Object.values(state.tech).reduce((a, c) => a + c, 0);
      statSummary = `
        <div class="stat-grid">
          <div class="stat-box"><span>سقف التقنيات:</span><strong>المستوى ${Math.min(5, lvl)}</strong></div>
          <div class="stat-box"><span>الأبحاث المنجزة:</span><strong>${totalTech} / ${TECHS.length * 5}</strong></div>
        </div>
      `;
    }

    const qBuild = state.queues.build;
    const thisUpgrading = qBuild && qBuild.id === bId;
    const otherUpgrading = qBuild && qBuild.id !== bId;

    const actionArea = isMax
      ? `<div class="list-card" style="justify-content:center;color:var(--gold-bright);font-weight:900;">وصل هذا المبنى إلى أقصى مستوى ملكي</div>`
      : thisUpgrading
        ? renderActiveQueueBlock("build")
        : `
          <div style="font-size:12px;font-weight:800;color:var(--gold-bright);">تكلفة الترقية إلى المستوى ${nextLvl} (${fmtTime(dur)}):</div>
          ${renderCostChips(cost)}
          ${
            reqKeepBlocked
              ? `<div class="btn-row">
                   <button class="btn-cok btn-crimson" id="m-go-keep" type="button">يتطلب القلعة الملكية مستوى ${nextLvl} — انتقال</button>
                 </div>`
              : `<div class="btn-row">
                   <button class="btn-cok btn-green" id="m-upgrade-btn" ${!hasRes(cost) || otherUpgrading ? "disabled" : ""} type="button">
                     ${svgIcon("ico-hammer", "svg-ico-sm")}
                     <span>${otherUpgrading ? "طابور البناء مشغول" : `ترقية إلى ${nextLvl}`}</span>
                   </button>
                 </div>`
          }
        `;

    let secondaryBtn = "";
    if (b.troopCat) {
      secondaryBtn = `<button class="btn-cok btn-gold" id="m-sec-act" type="button">${svgIcon("ico-army", "svg-ico-sm")}<span>فتح معسكر التدريب</span></button>`;
    } else if (bId === "academy") {
      secondaryBtn = `<button class="btn-cok btn-gold" id="m-sec-act" type="button">${svgIcon("ico-research", "svg-ico-sm")}<span>دخول قاعة الأبحاث</span></button>`;
    } else if (bId === "hospital") {
      secondaryBtn = `<button class="btn-cok btn-gold" id="m-sec-act" type="button">${svgIcon("ico-shield", "svg-ico-sm")}<span>غرفة علاج الجرحى</span></button>`;
    } else if (b.produces) {
      secondaryBtn = `<button class="btn-cok btn-slate" id="m-sec-act" type="button">${svgIcon(RES_META[b.produces].ico, "svg-ico-sm")}<span>حصاد الموارد الآن</span></button>`;
    }

    const html = `
      <div class="showcase-row">
        <img class="showcase-sprite" src="${b.sprite}" alt="${b.name}" />
        <div style="flex:1;display:flex;flex-direction:column;gap:5px;">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <span style="font-size:11px;color:var(--gold-bright);font-weight:800;">${b.category}</span>
            <span class="plaque-lvl">مستوى ${lvl} / ${b.maxLvl}</span>
          </div>
          <div style="font-size:12px;color:var(--text-muted);line-height:1.5;">${b.desc}</div>
        </div>
      </div>
      ${statSummary}
      ${secondaryBtn ? `<div class="btn-row">${secondaryBtn}</div>` : ""}
      ${actionArea}
    `;

    openModal(b.name, html, "building", { bId });

    if (thisUpgrading) bindActiveQueueBlock("build");
    const upgBtn = $("m-upgrade-btn");
    if (upgBtn) upgBtn.onclick = () => startBuildUpgrade(bId);
    const goKeep = $("m-go-keep");
    if (goKeep) goKeep.onclick = () => openBuildingModal("keep");

    const secBtn = $("m-sec-act");
    if (secBtn) {
      secBtn.onclick = () => {
        if (b.troopCat) openTrainModal(bId);
        else if (bId === "academy") openAcademyModal();
        else if (bId === "hospital") openArmyModal("hospital");
        else if (b.produces) {
          harvestBuilding(bId);
          openBuildingModal(bId);
        }
      };
    }
  }

  // ===== TRAINING MODAL =====
  function openTrainModal(bId, tierIdx = 0) {
    const b = BUILDINGS[bId];
    if (!b || !b.troopCat) return;
    const cat = TROOP_CATS[b.troopCat];
    const bLvl = state.buildings[bId] || 1;
    const tier = cat.tiers[tierIdx] || cat.tiers[0];
    const unlocked = bLvl >= tier.reqLvl;
    const maxBatch = getTrainBatchCap(bId);
    const owned = state.troops[tier.id] || 0;
    const atkBonus = 1 + (state.tech.forged_blades || 0) * 0.08;
    const defBonus = 1 + (state.tech.royal_armor || 0) * 0.08;

    const tabsHtml = `
      <div class="tier-tabs">
        ${cat.tiers
          .map((t, idx) => {
            const isUnl = bLvl >= t.reqLvl;
            return `<button class="tier-tab ${idx === tierIdx ? "active" : ""} ${!isUnl ? "locked" : ""}" data-tier="${idx}" type="button">T${t.tier}${!isUnl ? ` (م.${t.reqLvl})` : ""}</button>`;
          })
          .join("")}
      </div>
    `;

    const qTrain = state.queues.train;
    let bottomHtml = "";
    if (qTrain) {
      bottomHtml = renderActiveQueueBlock("train");
    } else if (!unlocked) {
      bottomHtml = `
        <div class="list-card" style="justify-content:center;color:#fca5a5;font-weight:800;">
          يُفتح عند ترقية ${b.name} إلى المستوى ${tier.reqLvl}
        </div>
        <div class="btn-row">
          <button class="btn-cok btn-gold" id="tr-go-upg" type="button">ترقية ${b.name}</button>
        </div>
      `;
    } else {
      const defQty = Math.min(maxBatch, 20);
      bottomHtml = `
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;font-weight:800;">
          <span>الكمية المطلوبة:</span>
          <strong style="color:var(--gold-bright);" id="tr-qty-label">${defQty} جندي</strong>
        </div>
        <div class="range-wrap">
          <input id="tr-range" type="range" min="1" max="${maxBatch}" value="${defQty}" />
        </div>
        <div class="btn-row">
          ${[10, 25, maxBatch]
            .map((v) => `<button class="btn-cok btn-slate" style="padding:6px;font-size:11.5px;" data-preset="${v}" type="button">${v === maxBatch ? "الحد الأقصى" : v}</button>`)
            .join("")}
        </div>
        <div id="tr-cost-wrap"></div>
        <div class="btn-row">
          <button class="btn-cok btn-green" id="tr-start-btn" type="button">
            ${svgIcon("ico-army", "svg-ico-sm")}
            <span id="tr-btn-txt">بدء التدريب</span>
          </button>
        </div>
      `;
    }

    const html = `
      ${tabsHtml}
      <div class="troop-hero-card">
        <img class="troop-hero-img" src="${cat.img}" alt="${tier.name}" />
        <div class="troop-hero-overlay">
          <div>
            <div style="font-size:15px;font-weight:900;color:var(--gold-bright);">T${tier.tier} — ${tier.name}</div>
            <div style="font-size:11.5px;color:#cbd5e1;">التخصص: ${cat.name}</div>
          </div>
          <span class="plaque-lvl">تمتلك: ${fmtFull(owned)}</span>
        </div>
      </div>
      <div class="stat-grid">
        <div class="stat-box"><span>الهجوم:</span><strong style="color:#fca5a5;">${Math.round(tier.atk * atkBonus)}</strong></div>
        <div class="stat-box"><span>الدفاع:</span><strong style="color:#93c5fd;">${Math.round(tier.def * defBonus)}</strong></div>
        <div class="stat-box"><span>نقاط الصحة:</span><strong style="color:#86efac;">${tier.hp}</strong></div>
        <div class="stat-box"><span>قوة الجندي:</span><strong style="color:var(--gold-bright);">${tier.power}</strong></div>
      </div>
      ${bottomHtml}
    `;

    openModal(`${b.name} — التدريب`, html, "train", { bId, tierIdx });

    dom.modalBody.querySelectorAll("[data-tier]").forEach((btn) => {
      btn.onclick = () => openTrainModal(bId, Number(btn.dataset.tier));
    });

    if (qTrain) {
      bindActiveQueueBlock("train");
      return;
    }

    const goUpg = $("tr-go-upg");
    if (goUpg) goUpg.onclick = () => openBuildingModal(bId);

    const range = $("tr-range");
    if (!range) return;

    const updateCalc = () => {
      const q = Math.max(1, Math.min(maxBatch, Number(range.value) || 1));
      const cost = { food: tier.food * q, wood: tier.wood * q, iron: tier.iron * q };
      const sec = getTrainDurationSec(q, tier.tier);
      $("tr-qty-label").textContent = `${q} جندي`;
      $("tr-cost-wrap").innerHTML = renderCostChips(cost);
      const btn = $("tr-start-btn");
      btn.disabled = !hasRes(cost);
      $("tr-btn-txt").textContent = `تدريب ${q} (${fmtTime(sec)})`;
    };

    range.oninput = updateCalc;
    dom.modalBody.querySelectorAll("[data-preset]").forEach((pBtn) => {
      pBtn.onclick = () => {
        range.value = pBtn.dataset.preset;
        updateCalc();
      };
    });
    $("tr-start-btn").onclick = () => startTroopTraining(tier.id, Number(range.value) || 1);
    updateCalc();
  }

  // ===== ACADEMY MODAL =====
  function openAcademyModal(branch = "economy") {
    const acLvl = state.buildings.academy || 1;
    const techs = TECHS.filter((t) => t.branch === branch);
    const qRes = state.queues.research;

    const cards = techs
      .map((t) => {
        const cur = state.tech[t.id] || 0;
        const max = cur >= t.maxLvl;
        const nextLvl = cur + 1;
        const cost = max ? {} : getTechCost(t.id, nextLvl);
        const blocked = !max && nextLvl > acLvl;
        const researchingThis = qRes && qRes.techId === t.id;
        return `
          <div class="list-card" style="flex-direction:column;align-items:stretch;gap:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <div style="display:flex;align-items:center;gap:8px;">
                ${svgIcon("ico-research", "q-ico")}
                <div>
                  <div style="font-size:13px;font-weight:900;color:#fef3c7;">${t.name}</div>
                  <div style="font-size:11px;color:#86efac;">${t.perLvlText}</div>
                </div>
              </div>
              <span class="plaque-lvl">${cur} / ${t.maxLvl}</span>
            </div>
            <div style="font-size:11.5px;color:var(--text-muted);">${t.desc}</div>
            ${
              max
                ? `<div style="font-size:11.5px;color:var(--gold-bright);font-weight:800;">تم إتقان هذه التقنية بالكامل</div>`
                : researchingThis
                  ? `<div style="font-size:11.5px;color:#4ade80;font-weight:800;">قيد التطوير حالياً...</div>`
                  : `
                    ${renderCostChips(cost)}
                    <button class="btn-cok ${blocked ? "btn-slate" : "btn-green"}" style="padding:7px 10px;font-size:12px;" data-res-id="${t.id}" ${blocked || !hasRes(cost) || qRes ? "disabled" : ""} type="button">
                      ${blocked ? `يتطلب الأكاديمية مستوى ${nextLvl}` : `بدء البحث إلى ${nextLvl} (${fmtTime(getTechDurationSec(nextLvl))})`}
                    </button>
                  `
            }
          </div>
        `;
      })
      .join("");

    const html = `
      <div class="tab-strip">
        <button class="tier-tab ${branch === "economy" ? "active" : ""}" id="ac-tab-eco" type="button">الاقتصاد والحكم</button>
        <button class="tier-tab ${branch === "warfare" ? "active" : ""}" id="ac-tab-war" type="button">الحرب والعتاد</button>
      </div>
      ${qRes ? renderActiveQueueBlock("research") : ""}
      ${cards}
    `;

    openModal(`الأكاديمية الملكية (مستوى ${acLvl})`, html, "academy", { branch });

    $("ac-tab-eco").onclick = () => openAcademyModal("economy");
    $("ac-tab-war").onclick = () => openAcademyModal("warfare");
    if (qRes) bindActiveQueueBlock("research");
    dom.modalBody.querySelectorAll("[data-res-id]").forEach((btn) => {
      btn.onclick = () => startResearch(btn.dataset.resId);
    });
  }

  // ===== ARMY & HOSPITAL MODAL =====
  function openArmyModal(tab = "army") {
    const totalTroops = getTotalTroops();
    const totalWounded = getTotalWounded();
    const hospCap = getHospitalCap();
    const power = calcPower();

    let contentHtml = "";
    if (tab === "army") {
      const catCards = Object.values(TROOP_CATS)
        .map((c) => {
          const catCount = c.tiers.reduce((acc, t) => acc + (state.troops[t.id] || 0), 0);
          const breakdown = c.tiers
            .filter((t) => (state.troops[t.id] || 0) > 0)
            .map((t) => `<span style="font-size:11px;color:#cbd5e1;">T${t.tier}: <strong style="color:#fff;">${fmtFull(state.troops[t.id])}</strong></span>`)
            .join(" • ");
          return `
            <div class="list-card">
              <div style="display:flex;align-items:center;gap:10px;">
                <img src="${c.img}" alt="${c.name}" style="width:52px;height:52px;object-fit:cover;border-radius:8px;border:1px solid var(--gold-dark);" />
                <div>
                  <div style="font-size:13.5px;font-weight:900;color:var(--gold-bright);">${c.name} (${fmtFull(catCount)})</div>
                  <div style="margin-top:2px;">${breakdown || '<span style="font-size:11px;color:var(--text-muted);">لا يوجد مقاتلون بعد</span>'}</div>
                </div>
              </div>
              <button class="btn-cok btn-gold" style="flex:0;padding:7px 12px;font-size:12px;" data-go-train="${c.buildingId}" type="button">تدريب</button>
            </div>
          `;
        })
        .join("");

      contentHtml = `
        <div class="stat-grid">
          <div class="stat-box"><span>إجمالي الجنود:</span><strong>${fmtFull(totalTroops)}</strong></div>
          <div class="stat-box"><span>قوة الجيش:</span><strong style="color:var(--gold-bright);">${fmtFull(power.troops)}</strong></div>
          <div class="stat-box"><span>سعة المسيرة:</span><strong>${fmtFull(getMarchCap())}</strong></div>
          <div class="stat-box"><span>الجرحى بالمستشفى:</span><strong style="color:#fca5a5;">${fmtFull(totalWounded)}</strong></div>
        </div>
        ${catCards}
      `;
    } else {
      const qHeal = state.queues.heal;
      if (qHeal) {
        contentHtml = renderActiveQueueBlock("heal");
      } else if (totalWounded === 0) {
        contentHtml = `
          <div class="stat-grid">
            <div class="stat-box"><span>سعة المستشفى:</span><strong>${fmtFull(hospCap)}</strong></div>
            <div class="stat-box"><span>الجرحى:</span><strong style="color:#4ade80;">0 (جاهزية كاملة)</strong></div>
          </div>
          <div class="list-card" style="justify-content:center;color:#86efac;font-weight:800;">
            جميع جنودك بصحة ممتازة ومستعدون للمعركة
          </div>
        `;
      } else {
        const entries = Object.entries(state.wounded).filter(([, qty]) => qty > 0);
        let healFood = 0;
        let healWood = 0;
        const rows = entries
          .map(([tid, qty]) => {
            const t = TROOP_BY_ID[tid];
            healFood += Math.round((t ? t.food : 20) * qty * 0.35);
            healWood += Math.round((t ? t.wood : 12) * qty * 0.25);
            return `
              <div class="list-card">
                <div style="font-size:13px;font-weight:800;">${t ? t.name : tid}</div>
                <span class="plaque-lvl">${qty} جريح</span>
              </div>
            `;
          })
          .join("");
        const cost = { food: healFood, wood: healWood };
        contentHtml = `
          <div class="stat-grid">
            <div class="stat-box"><span>إجمالي الجرحى:</span><strong style="color:#fca5a5;">${totalWounded}</strong></div>
            <div class="stat-box"><span>سعة المستشفى:</span><strong>${hospCap}</strong></div>
          </div>
          ${rows}
          ${renderCostChips(cost)}
          <div class="btn-row">
            <button class="btn-cok btn-green" id="h-heal-all" ${!hasRes(cost) ? "disabled" : ""} type="button">
              ${svgIcon("ico-shield", "svg-ico-sm")}
              <span>علاج كافة الجرحى</span>
            </button>
          </div>
        `;
      }
    }

    const html = `
      <div class="tab-strip">
        <button class="tier-tab ${tab === "army" ? "active" : ""}" id="arm-tab-army" type="button">تشكيل الجيش (${fmtNum(totalTroops)})</button>
        <button class="tier-tab ${tab === "hospital" ? "active" : ""}" id="arm-tab-hosp" type="button">المستشفى (${totalWounded})</button>
      </div>
      ${contentHtml}
    `;

    openModal("الجيش والمستشفى", html, "army", { tab });
    $("arm-tab-army").onclick = () => openArmyModal("army");
    $("arm-tab-hosp").onclick = () => openArmyModal("hospital");
    dom.modalBody.querySelectorAll("[data-go-train]").forEach((btn) => {
      btn.onclick = () => openTrainModal(btn.dataset.goTrain);
    });
    if (tab === "hospital" && state.queues.heal) bindActiveQueueBlock("heal");
    const healBtn = $("h-heal-all");
    if (healBtn) healBtn.onclick = startHealAll;
  }

  // ===== QUESTS MODAL =====
  function openQuestsModal() {
    const cards = QUESTS.map((q) => {
      const claimed = state.claimedQuests.includes(q.id);
      const done = q.check(state);
      const rTxt = Object.entries(q.reward)
        .filter(([k]) => k !== "item")
        .map(([k, v]) => `+${fmtNum(v)} ${RES_META[k].name}`)
        .concat(q.reward.item ? [ITEM_DEFS[q.reward.item].name] : [])
        .join(" • ");

      return `
        <div class="list-card" style="${claimed ? "opacity:0.55;" : ""}">
          <div style="flex:1;">
            <div style="font-size:13px;font-weight:900;color:${done ? "#86efac" : "#fef3c7"};">${escapeHtml(q.title)}</div>
            <div style="font-size:11px;color:var(--text-muted);margin:2px 0 4px;">${escapeHtml(q.desc)}</div>
            <div style="font-size:11px;color:var(--gold-bright);font-weight:800;">المكافأة: ${escapeHtml(rTxt)}</div>
          </div>
          ${
            claimed
              ? `<span class="plaque-lvl" style="background:rgba(22,163,74,0.45);">مُنجزة</span>`
              : done
                ? `<button class="btn-cok btn-green" style="flex:0;padding:7px 12px;font-size:12px;" data-claim-q="${q.id}" type="button">استلام</button>`
                : `<button class="btn-cok btn-gold" style="flex:0;padding:7px 12px;font-size:12px;" data-go-q="${q.id}" type="button">انتقال</button>`
          }
        </div>
      `;
    }).join("");

    openModal(`المهام الملكية (${state.claimedQuests.length}/${QUESTS.length})`, cards, "quests");
    dom.modalBody.querySelectorAll("[data-claim-q]").forEach((btn) => {
      btn.onclick = () => claimQuest(btn.dataset.claimQ);
    });
    dom.modalBody.querySelectorAll("[data-go-q]").forEach((btn) => {
      btn.onclick = () => {
        const q = QUESTS.find((x) => x.id === btn.dataset.goQ);
        if (q) q.go();
      };
    });
  }

  // ===== BAG / INVENTORY MODAL =====
  function openBagModal() {
    const owned = Object.entries(state.bag)
      .filter(([, count]) => count > 0)
      .map(([id, count]) => ({ def: ITEM_DEFS[id], count }))
      .filter((x) => Boolean(x.def));

    const html = owned.length
      ? owned
          .map(
            ({ def, count }) => `
            <div class="list-card">
              <div style="display:flex;align-items:center;gap:10px;">
                ${svgIcon(def.ico, "q-ico")}
                <div>
                  <div style="font-size:13px;font-weight:900;color:#fef3c7;">${def.name} <span style="color:var(--gold-bright);">×${count}</span></div>
                  <div style="font-size:11px;color:var(--text-muted);">${def.desc}</div>
                </div>
              </div>
              <button class="btn-cok btn-green" style="flex:0;padding:7px 12px;font-size:12px;" data-use-item="${def.id}" type="button">استخدام</button>
            </div>`
          )
          .join("")
      : `<div class="list-card" style="justify-content:center;color:var(--text-muted);">الحقيبة فارغة حالياً — أنجز المهام للحصول على صناديق وتسريعات</div>`;

    openModal("الحقيبة والكنوز", html, "bag");
    dom.modalBody.querySelectorAll("[data-use-item]").forEach((btn) => {
      btn.onclick = () => useBagItem(btn.dataset.useItem);
    });
  }

  // ===== MAIL MODAL =====
  function renderMailReport(r) {
    const icoMap = {
      victory: "ico-flag",
      defeat: "ico-alert",
      scout: "ico-scout",
      gather: "ico-bag",
      shield: "ico-shield",
    };
    const cls = r.kind || "scout";
    const ico = icoMap[cls] || "ico-info";

    const colsHtml =
      r.attStats && r.defStats
        ? `
        <div class="battle-cols">
          <div class="battle-col">
            <strong style="color:#93c5fd;">المهاجم: ${escapeHtml(r.attName || "")}</strong>
            <span>المرسل: <b>${fmtFull(r.attStats.sent)}</b></span>
            <span>الناجي: <b style="color:#86efac;">${fmtFull(r.attStats.alive)}</b></span>
            <span>الجرحى: <b style="color:#fde047;">${fmtFull(r.attStats.wounded)}</b></span>
            <span>القتلى: <b style="color:#fca5a5;">${fmtFull(r.attStats.dead)}</b></span>
          </div>
          <div class="battle-col">
            <strong style="color:#fca5a5;">المدافع: ${escapeHtml(r.defName || "")}</strong>
            <span>الحامية: <b>${fmtFull(r.defStats.sent)}</b></span>
            <span>الناجي: <b style="color:#86efac;">${fmtFull(r.defStats.alive)}</b></span>
            <span>الجرحى: <b style="color:#fde047;">${fmtFull(r.defStats.wounded)}</b></span>
            <span>القتلى: <b style="color:#fca5a5;">${fmtFull(r.defStats.dead)}</b></span>
          </div>
        </div>`
        : "";

    const scoutHtml = r.scoutUnits
      ? `<div class="stat-grid">
          ${Object.entries(r.scoutUnits)
            .filter(([, c]) => c > 0)
            .map(([tid, c]) => {
              const t = TROOP_BY_ID[tid];
              return `<div class="stat-box"><span>${escapeHtml(t ? t.name : tid)}</span><strong>${fmtFull(c)}</strong></div>`;
            })
            .join("")}
        </div>`
      : "";

    const lootEntries = Object.entries(r.loot || {}).filter(([k, v]) => RES_META[k] && v > 0);
    const lootHtml = lootEntries.length
      ? `<div style="display:flex;flex-wrap:wrap;gap:6px;">
          ${lootEntries
            .map(
              ([k, v]) =>
                `<span class="cost-chip ok" style="padding:4px 8px;font-size:11px;gap:5px;">${svgIcon(RES_META[k].ico, "svg-ico-sm")}<span dir="ltr">+${fmtFull(v)}</span></span>`
            )
            .join("")}
        </div>`
      : "";

    const healAction =
      (r.playerWounded || 0) > 0 && getTotalWounded() > 0
        ? `<button class="btn-cok btn-green" style="padding:6px 10px;font-size:11.5px;" data-mail-heal="1" type="button">${svgIcon("ico-shield", "svg-ico-sm")}<span>علاج الجرحى بالمستشفى (${getTotalWounded()})</span></button>`
        : "";

    return `
      <div class="battle-banner ${cls}">
        <span style="display:flex;align-items:center;gap:6px;">${svgIcon(ico, "svg-ico-sm")}<span>${escapeHtml(r.outcomeLabel || "")}</span></span>
        <span style="font-size:11px;opacity:0.9;">${escapeHtml(r.coords || "")}</span>
      </div>
      ${colsHtml}
      ${scoutHtml}
      ${lootHtml}
      ${healAction}
    `;
  }

  function openMailModal(tab = "all") {
    const filtered = state.mail.filter((m) =>
      tab === "war" ? m.type === "war" : tab === "system" ? m.type !== "war" : true
    );
    const unread = state.mail.filter((m) => !m.read).length;

    const listHtml = filtered.length
      ? filtered
          .map(
            (m) => `
          <div class="list-card" style="flex-direction:column;align-items:stretch;gap:7px;${!m.read ? "border-color:var(--gold-bright);" : ""}">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:13.5px;color:${m.read ? "#e2e8f0" : "var(--gold-bright)"};">${escapeHtml(m.title)}</strong>
              <span style="font-size:10.5px;color:var(--text-muted);">${escapeHtml(m.time)}</span>
            </div>
            <div style="font-size:11px;color:#93c5fd;font-weight:800;">من: ${escapeHtml(m.sender)}</div>
            ${m.report ? renderMailReport(m.report) : ""}
            <div style="font-size:12px;color:#cbd5e1;line-height:1.6;">${escapeHtml(m.body)}</div>
            ${
              !m.read
                ? `<button class="btn-cok btn-slate" style="padding:5px 10px;font-size:11px;align-self:flex-end;" data-read-mail="${escapeHtml(m.id)}" type="button">تحديد كمقروءة</button>`
                : ""
            }
          </div>`
          )
          .join("")
      : `<div class="list-card" style="justify-content:center;color:var(--text-muted);">لا توجد رسائل في هذا القسم</div>`;

    const html = `
      <div class="tab-strip-3">
        <button class="tier-tab ${tab === "all" ? "active" : ""}" data-mail-tab="all" type="button">الكل (${state.mail.length})</button>
        <button class="tier-tab ${tab === "war" ? "active" : ""}" data-mail-tab="war" type="button">تقارير الحرب</button>
        <button class="tier-tab ${tab === "system" ? "active" : ""}" data-mail-tab="system" type="button">النظام</button>
      </div>
      ${
        unread > 0
          ? `<button class="btn-cok btn-slate" style="padding:6px 10px;font-size:11.5px;" id="m-read-all" type="button">تحديد الكل كمقروء (${unread})</button>`
          : ""
      }
      ${listHtml}
    `;

    openModal("ديوان البريد وتقارير الحرب", html, "mail", { tab });
    dom.modalBody.querySelectorAll("[data-mail-tab]").forEach((btn) => {
      btn.onclick = () => openMailModal(btn.dataset.mailTab);
    });
    const readAllBtn = $("m-read-all");
    if (readAllBtn) {
      readAllBtn.onclick = () => {
        state.mail.forEach((m) => (m.read = true));
        saveState();
        syncAllUI();
        openMailModal(tab);
      };
    }
    dom.modalBody.querySelectorAll("[data-mail-heal]").forEach((btn) => {
      btn.onclick = () => openArmyModal("hospital");
    });
    dom.modalBody.querySelectorAll("[data-read-mail]").forEach((btn) => {
      btn.onclick = () => {
        const msg = state.mail.find((x) => x.id === btn.dataset.readMail);
        if (msg) msg.read = true;
        saveState();
        syncAllUI();
        openMailModal(tab);
      };
    });
  }

  // ===== SHIELD MODAL =====
  function openShieldModal() {
    const remSec = Math.max(0, Math.floor((state.shieldUntil - Date.now()) / 1000));
    const shieldItems = state.bag.shield_8h || 0;
    const html = `
      <div class="list-card" style="flex-direction:column;align-items:center;text-align:center;gap:8px;padding:16px;">
        ${svgIcon("ico-shield", "world-svg")}
        <div style="font-size:15px;font-weight:900;color:${remSec > 0 ? "#86efac" : "#fca5a5"};">
          ${remSec > 0 ? "درع السلام الملكي مفعّل" : "درع السلام غير مفعّل"}
        </div>
        <div style="font-size:18px;font-weight:900;color:var(--gold-bright);" id="m-shield-countdown">
          ${remSec > 0 ? fmtTime(remSec) : "00:00:00"}
        </div>
        <div style="font-size:12px;color:var(--text-muted);">
          يحمي قلعتك من غارات الأعداء المفاجئة على خريطة المملكة.
        </div>
      </div>
      <div class="btn-row">
        <button class="btn-cok btn-green" id="m-add-shield" ${shieldItems <= 0 ? "disabled" : ""} type="button">
          ${svgIcon("ico-shield", "svg-ico-sm")}
          <span>تمديد +8 ساعات (لديك: ${shieldItems})</span>
        </button>
      </div>
    `;
    openModal("درع السلام والحماية", html, "shield");
    const addBtn = $("m-add-shield");
    if (addBtn) {
      addBtn.onclick = () => useBagItem("shield_8h");
    }
  }

  // ===== LORD PROFILE MODAL =====
  function openProfileModal() {
    const power = calcPower();
    const lordLvl = calcLordLevel();
    const html = `
      <div class="showcase-row">
        <div class="lord-avatar-wrap" style="width:68px;height:68px;">
          <svg class="lord-avatar-svg"><use href="#ico-king-crest" /></svg>
          <span class="lord-lvl-badge">${lordLvl}</span>
        </div>
        <div style="flex:1;">
          <div style="font-size:16px;font-weight:900;color:var(--gold-bright);">${escapeHtml(state.lordName)}</div>
          <div style="font-size:12px;color:#cbd5e1;">${escapeHtml(state.castleName)} • VIP ${state.vipLevel}</div>
          <div style="font-size:13px;color:#86efac;font-weight:900;margin-top:4px;">القوة الكلية: ${fmtFull(power.total)}</div>
        </div>
      </div>
      <div class="stat-grid">
        <div class="stat-box"><span>قوة المباني:</span><strong>${fmtFull(power.buildings)}</strong></div>
        <div class="stat-box"><span>قوة الجيش:</span><strong>${fmtFull(power.troops)}</strong></div>
        <div class="stat-box"><span>قوة الأبحاث:</span><strong>${fmtFull(power.tech)}</strong></div>
        <div class="stat-box"><span>المهام المنجزة:</span><strong>${state.claimedQuests.length}/${QUESTS.length}</strong></div>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;">
        <label style="font-size:12px;font-weight:800;color:var(--gold-bright);">اسم القائد / الملك:</label>
        <input class="input-dark" id="prof-lord-name" maxlength="20" value="${escapeHtml(state.lordName)}" />
        <label style="font-size:12px;font-weight:800;color:var(--gold-bright);">اسم القلعة:</label>
        <input class="input-dark" id="prof-castle-name" maxlength="22" value="${escapeHtml(state.castleName)}" />
      </div>
      <div class="btn-row">
        <button class="btn-cok btn-green" id="prof-save-btn" type="button">حفظ البيانات</button>
        <button class="btn-cok btn-crimson" id="prof-reset-btn" type="button">إعادة تعيين</button>
      </div>
      <div id="prof-confirm-reset" class="hidden list-card" style="border-color:#ef4444;justify-content:space-between;">
        <span style="font-size:12px;color:#fca5a5;">تأكيد مسح الحفظ والبدء من جديد؟</span>
        <button class="btn-cok btn-crimson" style="flex:0;padding:6px 12px;font-size:12px;" id="prof-reset-yes" type="button">نعم امسح</button>
      </div>
    `;
    openModal("ملف القائد الملكي", html, "profile");
    $("prof-save-btn").onclick = () => {
      const ln = $("prof-lord-name").value.trim();
      const cn = $("prof-castle-name").value.trim();
      if (ln) state.lordName = ln;
      if (cn) state.castleName = cn;
      saveState();
      syncAllUI();
      showToast("تم تحديث لقب الملك واسم القلعة");
      closeModal();
    };
    $("prof-reset-btn").onclick = () => {
      $("prof-confirm-reset").classList.remove("hidden");
    };
    $("prof-reset-yes").onclick = () => {
      state = createDefaultState();
      saveState();
      syncAllUI();
      recenterCastle();
      closeModal();
      showToast("بدأت حقبة جديدة في سيوف الملوك");
    };
  }

  // ===== VIEW MODE SWITCHER (CASTLE <-> KINGDOM) =====
  function setViewMode(mode) {
    viewMode = mode === "kingdom" ? "kingdom" : "castle";
    dom.viewport.classList.toggle("hidden", viewMode === "kingdom");
    dom.kingdomViewport?.classList.toggle("hidden", viewMode !== "kingdom");
    document.body.classList.toggle("in-kingdom", viewMode === "kingdom");
    if (dom.dockWorldIcon) {
      dom.dockWorldIcon.setAttribute("href", viewMode === "kingdom" ? "#ico-castle" : "#ico-world");
    }
    if (dom.dockWorldLabel) {
      dom.dockWorldLabel.textContent = viewMode === "kingdom" ? "القلعة" : "المملكة";
    }
    const recenterSpan = dom.btnRecenter?.querySelector("span");
    if (recenterSpan) {
      recenterSpan.textContent = viewMode === "kingdom" ? "موقعي" : "القلعة";
    }
    hideRadialMenu();
    closePopover();
    if (viewMode === "kingdom") {
      window.SOK_WORLD?.onEnter?.();
    } else {
      window.SOK_WORLD?.hideTileCard?.();
    }
  }

  // ===== 60FPS DUAL-CANVAS LIVING CASTLE RENDERER =====
  const sparkles = [];
  const castleRings = [];
  function spawnSparkles(pctX, pctY, color = "#fde047") {
    const cx = (pctX / 100) * WORLD_W;
    const cy = (pctY / 100) * WORLD_H;
    castleRings.push({ x: cx, y: cy, r: 10, maxR: 68, life: 1.0, speed: 1.85, width: 3.0, color });
    castleRings.push({ x: cx, y: cy, r: 4, maxR: 44, life: 0.85, speed: 1.25, width: 1.8, color: "#fffbeb" });
    for (let i = 0; i < 24; i++) {
      const ang = (Math.PI * 2 * i) / 24 + Math.random() * 0.3;
      const spd = 0.8 + Math.random() * 2.4;
      sparkles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.1,
        life: 1.0,
        size: 2.2 + Math.random() * 2.5,
        color,
      });
    }
  }

  function startAmbientCanvas() {
    const gCanvas = dom.groundFxCanvas;
    const canvas = dom.ambientCanvas;
    if (!gCanvas || !canvas) return;
    gCanvas.width = WORLD_W;
    gCanvas.height = WORLD_H;
    canvas.width = WORLD_W;
    canvas.height = WORLD_H;
    const gCtx = gCanvas.getContext("2d");
    const ctx = canvas.getContext("2d");

    const cavSprite = new Image();
    cavSprite.src = "./assets/wm_cavalry.webp";

    const clouds = Array.from({ length: 5 }, (_, i) => ({
      x: (i * 280) % WORLD_W,
      y: 110 + (i % 3) * 205,
      rx: 165 + (i % 2) * 58,
      ry: 56 + (i % 2) * 20,
      spd: 0.13 + (i % 3) * 0.035,
      vy: 0.03 + (i % 2) * 0.015,
    }));

    // River / moat shimmer glints along eastern cliff river & bridge arch
    const riverWaypoints = [
      [1055, 290],
      [1088, 375],
      [1072, 470],
      [990, 545],
      [885, 610],
      [790, 650],
      [670, 720],
      [560, 805],
    ];
    const riverGlints = [];
    for (let i = 0; i < riverWaypoints.length - 1; i++) {
      const [x1, y1] = riverWaypoints[i];
      const [x2, y2] = riverWaypoints[i + 1];
      const steps = i === riverWaypoints.length - 2 ? 2 : 4;
      for (let k = 0; k < steps; k++) {
        const f = (k + 0.5) / steps;
        riverGlints.push({
          x: x1 + (x2 - x1) * f + ((i + k) % 2 === 0 ? 8 : -10),
          y: y1 + (y2 - y1) * f + ((k % 3) - 1) * 6,
          phase: i * 1.4 + k * 0.85,
          len: 7 + ((i + k) % 3) * 3.5,
        });
      }
    }

    const torches = [
      [0.442, 0.562],
      [0.476, 0.562],
      [0.498, 0.556],
      [0.425, 0.248],
      [0.578, 0.248],
      [0.345, 0.206],
      [0.666, 0.206],
      [0.226, 0.298],
      [0.776, 0.302],
      [0.332, 0.49],
      [0.668, 0.495],
      [0.744, 0.408],
      [0.908, 0.228],
      [0.862, 0.852],
    ].map(([px, py], i) => ({ x: WORLD_W * px, y: WORLD_H * py, phase: i * 0.77 }));

    const chimneys = [
      { x: WORLD_W * 0.739, y: WORLD_H * 0.358, rate: 0.34, sparks: true, spread: 5 },
      { x: WORLD_W * 0.918, y: WORLD_H * 0.198, rate: 0.26, sparks: false, spread: 4 },
      { x: WORLD_W * 0.66, y: WORLD_H * 0.288, rate: 0.14, sparks: false, spread: 3 },
      { x: WORLD_W * 0.426, y: WORLD_H * 0.325, rate: 0.14, sparks: false, spread: 3 },
    ];

    const perimeterFlags = [
      { x: WORLD_W * 0.412, y: WORLD_H * 0.114, h: 17, col: "#b91c1c" },
      { x: WORLD_W * 0.595, y: WORLD_H * 0.114, h: 17, col: "#b91c1c" },
      { x: WORLD_W * 0.345, y: WORLD_H * 0.192, h: 15, col: "#991b1b" },
      { x: WORLD_W * 0.668, y: WORLD_H * 0.192, h: 15, col: "#991b1b" },
    ];
    const keepImperialFlags = [
      { x: WORLD_W * 0.468, y: WORLD_H * 0.125, h: 19, col: "#d97706" },
      { x: WORLD_W * 0.532, y: WORLD_H * 0.125, h: 19, col: "#d97706" },
    ];

    const sunMotes = Array.from({ length: 18 }, (_, i) => ({
      x: ((i * 73) % WORLD_W),
      y: ((i * 59) % WORLD_H),
      vx: 0.08 + (i % 3) * 0.04,
      vy: 0.05 + (i % 2) * 0.03,
      r: 1.2 + (i % 3) * 0.7,
      phase: i * 0.9,
    }));

    const birds = Array.from({ length: 5 }, (_, i) => ({
      cx: WORLD_W * (0.28 + i * 0.11),
      cy: WORLD_H * (0.14 + (i % 2) * 0.08),
      ang: i * 1.2,
      r: 36 + i * 9,
      spd: 0.011 + i * 0.002,
    }));

    // Real cobblestone walkways passing naturally under gate archways
    const cavRoutes = [
      {
        pts: [
          [0.79, 0.86],
          [0.68, 0.78],
          [0.56, 0.7],
          [0.47, 0.63],
          [0.46, 0.55],
          [0.475, 0.44],
          [0.52, 0.37],
          [0.505, 0.3],
        ],
        phase: 0.15,
        spd: 0.00045,
        always: true,
      },
      {
        pts: [
          [0.515, 0.39],
          [0.59, 0.425],
          [0.655, 0.45],
        ],
        phase: 0.85,
        spd: 0.0006,
        always: true,
      },
    ];

    const infPatrols = [
      {
        pts: [
          [0.46, 0.46],
          [0.515, 0.39],
          [0.535, 0.32],
          [0.495, 0.31],
        ],
        phase: 0.0,
        spd: 0.00055,
      },
      {
        pts: [
          [0.46, 0.46],
          [0.515, 0.39],
          [0.535, 0.32],
          [0.495, 0.31],
        ],
        phase: 0.42,
        spd: 0.00055,
      },
      {
        pts: [
          [0.465, 0.44],
          [0.395, 0.415],
          [0.355, 0.395],
        ],
        phase: 0.25,
        spd: 0.00062,
      },
      {
        pts: [
          [0.465, 0.44],
          [0.395, 0.415],
          [0.355, 0.395],
        ],
        phase: 0.68,
        spd: 0.00062,
      },
      {
        pts: [
          [0.52, 0.67],
          [0.64, 0.75],
          [0.75, 0.83],
        ],
        phase: 0.1,
        spd: 0.0005,
      },
      {
        pts: [
          [0.52, 0.67],
          [0.64, 0.75],
          [0.75, 0.83],
        ],
        phase: 0.9,
        spd: 0.0005,
      },
    ];

    const particles = [];
    const MAX_PARTICLES = 180;
    function spawnParticle(kind, x, y, spread = 5) {
      if (particles.length >= MAX_PARTICLES) return;
      const ox = x + (Math.random() - 0.5) * spread * 2;
      const oy = y + (Math.random() - 0.5) * spread * 0.7;
      if (kind === "smoke") {
        particles.push({
          kind,
          x: ox,
          y: oy,
          vx: 0.14 + (Math.random() - 0.5) * 0.18,
          vy: -0.45 - Math.random() * 0.3,
          r: 4.5 + Math.random() * 4.5,
          life: 1.0,
          decay: 0.013 + Math.random() * 0.008,
        });
      } else if (kind === "ember") {
        particles.push({
          kind,
          x: ox,
          y: oy,
          vx: (Math.random() - 0.5) * 0.45 + 0.08,
          vy: -0.65 - Math.random() * 0.55,
          r: 1.3 + Math.random() * 1.4,
          life: 1.0,
          decay: 0.025 + Math.random() * 0.015,
        });
      } else if (kind === "spark") {
        particles.push({
          kind,
          x: ox,
          y: oy,
          vx: (Math.random() - 0.5) * 1.1,
          vy: -0.9 - Math.random() * 0.9,
          r: 1.6 + Math.random() * 1.4,
          life: 1.0,
          decay: 0.032 + Math.random() * 0.018,
        });
      } else if (kind === "dust") {
        particles.push({
          kind,
          x: ox,
          y: oy,
          vx: (Math.random() - 0.5) * 0.22,
          vy: -0.15 - Math.random() * 0.14,
          r: 2.2 + Math.random() * 2.4,
          life: 0.85,
          decay: 0.028,
        });
      } else if (kind === "arcane") {
        particles.push({
          kind,
          x: ox,
          y: oy,
          vx: (Math.random() - 0.5) * 0.26,
          vy: -0.55 - Math.random() * 0.45,
          r: 2.0 + Math.random() * 1.6,
          life: 1.0,
          decay: 0.022,
        });
      } else if (kind === "heal") {
        particles.push({
          kind,
          x: ox,
          y: oy,
          vx: (Math.random() - 0.5) * 0.24,
          vy: -0.5 - Math.random() * 0.4,
          r: 2.0 + Math.random() * 1.5,
          life: 1.0,
          decay: 0.022,
        });
      }
    }

    function samplePolyline(ptsPct, phase) {
      const u = 1 - Math.abs((phase % 2) - 1);
      const n = ptsPct.length - 1;
      const segF = u * n;
      const idx = Math.min(n - 1, Math.max(0, Math.floor(segF)));
      const frac = segF - idx;
      const p0 = ptsPct[idx];
      const p1 = ptsPct[idx + 1];
      const x = (p0[0] + (p1[0] - p0[0]) * frac) * WORLD_W;
      const y = (p0[1] + (p1[1] - p0[1]) * frac) * WORLD_H;
      const movingForward = (phase % 2) < 1;
      const rawDx = p1[0] - p0[0];
      const rawDy = p1[1] - p0[1];
      return {
        x,
        y,
        dx: movingForward ? rawDx : -rawDx,
        dy: movingForward ? rawDy : -rawDy,
      };
    }

    function drawStarGlint(targetCtx, x, y, r, alpha) {
      if (alpha <= 0.06) return;
      targetCtx.save();
      targetCtx.globalAlpha = alpha;
      targetCtx.fillStyle = "#fef9c3";
      targetCtx.beginPath();
      targetCtx.moveTo(x, y - r);
      targetCtx.quadraticCurveTo(x, y, x + r, y);
      targetCtx.quadraticCurveTo(x, y, x, y + r);
      targetCtx.quadraticCurveTo(x, y, x - r, y);
      targetCtx.quadraticCurveTo(x, y, x, y - r);
      targetCtx.fill();
      targetCtx.restore();
    }

    function drawPennant(targetCtx, fx, fy, h, col, ts, seed) {
      const wave = Math.sin(ts * 0.011 + seed) * 2.4;
      targetCtx.strokeStyle = "#d4a038";
      targetCtx.lineWidth = 1.6;
      targetCtx.beginPath();
      targetCtx.moveTo(fx, fy + h);
      targetCtx.lineTo(fx, fy);
      targetCtx.stroke();

      targetCtx.fillStyle = col;
      targetCtx.beginPath();
      targetCtx.moveTo(fx, fy + 1);
      targetCtx.lineTo(fx + 14, fy + 4 + wave * 0.5);
      targetCtx.lineTo(fx + 11, fy + 7.5 + wave * 0.4);
      targetCtx.lineTo(fx, fy + 10);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.strokeStyle = "#fde68a";
      targetCtx.lineWidth = 0.7;
      targetCtx.stroke();
    }

    function frame(ts) {
      if (viewMode !== "castle") {
        requestAnimationFrame(frame);
        return;
      }

      const now = Date.now();
      gCtx.clearRect(0, 0, WORLD_W, WORLD_H);
      ctx.clearRect(0, 0, WORLD_W, WORLD_H);

      // ===== LAYER A: GROUND FX CANVAS (UNDER BUILDINGS) =====
      // 1. River & moat shimmer ripples
      gCtx.save();
      gCtx.lineCap = "round";
      for (const gl of riverGlints) {
        const w = 0.5 + 0.5 * Math.sin(ts * 0.004 + gl.phase);
        const dx = Math.sin(ts * 0.002 + gl.phase) * 3.5;
        gCtx.strokeStyle = `rgba(224, 247, 250, ${(0.14 + 0.26 * w).toFixed(2)})`;
        gCtx.lineWidth = 1.5;
        gCtx.beginPath();
        gCtx.moveTo(gl.x - gl.len + dx, gl.y + 2);
        gCtx.quadraticCurveTo(gl.x + dx, gl.y - 1.5, gl.x + gl.len + dx, gl.y - 2);
        gCtx.stroke();
      }
      gCtx.restore();

      // 2. Drifting cloud shadows across ground
      for (const c of clouds) {
        c.x += c.spd;
        c.y += c.vy;
        if (c.x - c.rx > WORLD_W) c.x = -c.rx;
        if (c.y - c.ry > WORLD_H) c.y = -c.ry;
        const grad = gCtx.createRadialGradient(c.x, c.y, 12, c.x, c.y, c.rx);
        grad.addColorStop(0, "rgba(6, 10, 18, 0.14)");
        grad.addColorStop(0.65, "rgba(6, 10, 18, 0.06)");
        grad.addColorStop(1, "rgba(6, 10, 18, 0)");
        gCtx.fillStyle = grad;
        gCtx.save();
        gCtx.translate(c.x, c.y);
        gCtx.scale(1, c.ry / c.rx);
        gCtx.beginPath();
        gCtx.arc(0, 0, c.rx, 0, Math.PI * 2);
        gCtx.fill();
        gCtx.restore();
      }

      // 3. Building Prestige Level Rings & Active Queue Auras (under buildings)
      const qBuild = state.queues.build;
      const qTrain = state.queues.train;
      const qRes = state.queues.research;
      const qHeal = state.queues.heal;
      const shieldActive = (state.shieldUntil || 0) > now;

      for (const b of BUILDING_ORDER) {
        const lvl = state.buildings[b.id] || 1;
        const tier = getBuildingTier(lvl);
        const bx = (b.x / 100) * WORLD_W;
        const by = (b.y / 100) * WORLD_H + (b.w / 100) * WORLD_W * 0.16;
        const rx = (getBuildingWidthPct(b, tier) / 100) * WORLD_W * 0.48;
        const ry = rx * 0.42;

        if (tier === 2) {
          gCtx.strokeStyle = "rgba(96, 165, 250, 0.25)";
          gCtx.lineWidth = 1.6;
          gCtx.beginPath();
          gCtx.ellipse(bx, by, rx, ry, 0, 0, Math.PI * 2);
          gCtx.stroke();
        } else if (tier >= 3) {
          const pulse = 0.78 + 0.22 * Math.sin(ts * 0.003 + bx);
          const ag = gCtx.createRadialGradient(bx, by, rx * 0.2, bx, by, rx * 1.18);
          ag.addColorStop(0, `rgba(250, 204, 21, ${(0.24 * pulse).toFixed(2)})`);
          ag.addColorStop(0.65, `rgba(245, 158, 11, ${(0.1 * pulse).toFixed(2)})`);
          ag.addColorStop(1, "rgba(0, 0, 0, 0)");
          gCtx.fillStyle = ag;
          gCtx.beginPath();
          gCtx.ellipse(bx, by, rx * 1.18, ry * 1.18, 0, 0, Math.PI * 2);
          gCtx.fill();

          gCtx.strokeStyle = `rgba(250, 204, 21, ${(0.45 * pulse).toFixed(2)})`;
          gCtx.lineWidth = 1.8;
          gCtx.beginPath();
          gCtx.ellipse(bx, by, rx, ry, 0, 0, Math.PI * 2);
          gCtx.stroke();

          if (tier === 4) {
            gCtx.strokeStyle = `rgba(253, 224, 71, ${(0.6 * pulse).toFixed(2)})`;
            gCtx.lineWidth = 1.5;
            gCtx.beginPath();
            gCtx.ellipse(bx, by, rx * 1.12, ry * 1.12, 0, 0, Math.PI * 2);
            gCtx.stroke();
          }
        }

        if (qBuild && qBuild.id === b.id) {
          gCtx.save();
          gCtx.strokeStyle = "rgba(251, 191, 36, 0.85)";
          gCtx.lineWidth = 2.2;
          gCtx.setLineDash([10, 6]);
          gCtx.lineDashOffset = -(ts * 0.03);
          gCtx.beginPath();
          gCtx.ellipse(bx, by, rx * 1.05, ry * 1.05, 0, 0, Math.PI * 2);
          gCtx.stroke();
          gCtx.restore();
        }
        if (qTrain && qTrain.buildingId === b.id) {
          const p = 0.45 + 0.35 * Math.sin(ts * 0.008);
          gCtx.strokeStyle = `rgba(239, 68, 68, ${p.toFixed(2)})`;
          gCtx.lineWidth = 2.0;
          gCtx.beginPath();
          gCtx.ellipse(bx, by, rx * 1.02, ry * 1.02, 0, 0, Math.PI * 2);
          gCtx.stroke();
        }
        if (qRes && b.id === "academy") {
          const p = 0.45 + 0.35 * Math.sin(ts * 0.008);
          gCtx.strokeStyle = `rgba(167, 139, 250, ${p.toFixed(2)})`;
          gCtx.lineWidth = 2.0;
          gCtx.beginPath();
          gCtx.ellipse(bx, by, rx * 1.02, ry * 1.02, 0, 0, Math.PI * 2);
          gCtx.stroke();
        }
        if (qHeal && b.id === "hospital") {
          const p = 0.45 + 0.35 * Math.sin(ts * 0.008);
          gCtx.strokeStyle = `rgba(74, 222, 128, ${p.toFixed(2)})`;
          gCtx.lineWidth = 2.0;
          gCtx.beginPath();
          gCtx.ellipse(bx, by, rx * 1.02, ry * 1.02, 0, 0, Math.PI * 2);
          gCtx.stroke();
        }
        if (shieldActive && b.id === "keep") {
          const p = 0.75 + 0.25 * Math.sin(ts * 0.004);
          gCtx.strokeStyle = `rgba(56, 189, 248, ${(0.55 * p).toFixed(2)})`;
          gCtx.lineWidth = 2.4;
          gCtx.beginPath();
          gCtx.ellipse(WORLD_W * 0.5, WORLD_H * 0.255, 148, 42, 0, 0, Math.PI * 2);
          gCtx.stroke();
        }
      }

      // 4. Royal Mounted Cavalry & Armored Infantry Patrols on Cobblestone Paths (under buildings/archways)
      const totalTroops = getTotalTroops(state);
      for (let i = 0; i < cavRoutes.length; i++) {
        const cr = cavRoutes[i];
        if (i === 1 && totalTroops < 50 && !(qTrain && qTrain.buildingId === "stables")) continue;
        cr.phase = (cr.phase + cr.spd) % 2;
        const pt = samplePolyline(cr.pts, cr.phase);
        const facingRight = pt.dx >= 0;
        const bob = Math.abs(Math.sin(ts * 0.015 + i * 2)) * 1.6;

        if (Math.random() < 0.08) spawnParticle("dust", pt.x + (facingRight ? -7 : 7), pt.y + 4, 2);

        gCtx.fillStyle = "rgba(0, 0, 0, 0.45)";
        gCtx.beginPath();
        gCtx.ellipse(pt.x, pt.y + 5, 11, 4.5, 0, 0, Math.PI * 2);
        gCtx.fill();

        if (cavSprite.complete && cavSprite.naturalWidth > 0) {
          gCtx.save();
          gCtx.translate(pt.x, pt.y - 7 - bob);
          if (!facingRight) gCtx.scale(-1, 1);
          gCtx.drawImage(cavSprite, -14, -13.5, 28, 27);
          gCtx.restore();

          // Tiny crimson-gold lance pennant
          const px = pt.x + (facingRight ? -2 : 2);
          gCtx.strokeStyle = "#f7d277";
          gCtx.lineWidth = 1.2;
          gCtx.beginPath();
          gCtx.moveTo(px, pt.y - 2 - bob);
          gCtx.lineTo(px, pt.y - 22 - bob);
          gCtx.stroke();
          gCtx.fillStyle = "#b91c1c";
          gCtx.beginPath();
          gCtx.moveTo(px, pt.y - 21 - bob);
          gCtx.lineTo(px + (facingRight ? -10 : 10), pt.y - 18 - bob);
          gCtx.lineTo(px, pt.y - 14 - bob);
          gCtx.closePath();
          gCtx.fill();
        }
      }

      for (let i = 0; i < infPatrols.length; i++) {
        const g = infPatrols[i];
        g.phase = (g.phase + g.spd) % 2;
        const pt = samplePolyline(g.pts, g.phase);
        const bob = Math.abs(Math.sin(ts * 0.012 + i * 1.3)) * 1.3;
        const dirSign = pt.dx >= 0 ? 1 : -1;

        gCtx.fillStyle = "rgba(0, 0, 0, 0.46)";
        gCtx.beginPath();
        gCtx.ellipse(pt.x, pt.y + 4, 4.2, 1.8, 0, 0, Math.PI * 2);
        gCtx.fill();

        // Steel spear
        gCtx.strokeStyle = "#cbd5e1";
        gCtx.lineWidth = 1.1;
        gCtx.beginPath();
        gCtx.moveTo(pt.x + dirSign * 3.5, pt.y + 2 - bob);
        gCtx.lineTo(pt.x + dirSign * 3.5, pt.y - 11 - bob);
        gCtx.stroke();

        // Crimson surcoat + steel pauldron body
        gCtx.fillStyle = "#991b1b";
        gCtx.fillRect(pt.x - 2.4, pt.y - 5.5 - bob, 4.8, 6.8);
        gCtx.fillStyle = "#cbd5e1";
        gCtx.beginPath();
        gCtx.arc(pt.x, pt.y - 7.5 - bob, 2.2, 0, Math.PI * 2);
        gCtx.fill();
        // Shield accent
        gCtx.fillStyle = "#d4a038";
        gCtx.fillRect(pt.x - dirSign * 3.5, pt.y - 4.5 - bob, 1.8, 3.8);
      }

      // ===== LAYER B: AMBIENT OVERLAY CANVAS (OVER BUILDINGS) =====
      // 1. Sunset Diagonal Sunbeams & Golden Dust Motes
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let b = 0; b < 3; b++) {
        const bx0 = 90 + b * 360 + Math.sin(ts * 0.0005 + b) * 24;
        const beam = ctx.createLinearGradient(bx0, 0, bx0 + 300, WORLD_H);
        beam.addColorStop(0, "rgba(255, 224, 150, 0.045)");
        beam.addColorStop(0.55, "rgba(255, 206, 120, 0.02)");
        beam.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(bx0, 0);
        ctx.lineTo(bx0 + 135, 0);
        ctx.lineTo(bx0 + 480, WORLD_H);
        ctx.lineTo(bx0 + 290, WORLD_H);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      for (const m of sunMotes) {
        m.x += m.vx;
        m.y += m.vy;
        if (m.x > WORLD_W) m.x = 0;
        if (m.y > WORLD_H) m.y = 0;
        const a = 0.14 + 0.18 * (0.5 + 0.5 * Math.sin(ts * 0.003 + m.phase));
        ctx.fillStyle = `rgba(254, 240, 138, ${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Volumetric Flickering Torches & Embers
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const t of torches) {
        const fl = 0.72 + 0.28 * Math.sin(ts * 0.015 + t.phase);
        const rad = 14 + 4 * fl;
        const tg = ctx.createRadialGradient(t.x, t.y, 1, t.x, t.y, rad);
        tg.addColorStop(0, `rgba(254, 240, 138, ${(0.88 * fl).toFixed(2)})`);
        tg.addColorStop(0.45, `rgba(249, 115, 22, ${(0.55 * fl).toFixed(2)})`);
        tg.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.arc(t.x, t.y, rad, 0, Math.PI * 2);
        ctx.fill();

        // Bright flame core
        ctx.fillStyle = `rgba(255, 251, 210, ${(0.85 * fl).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(t.x, t.y - 1.5, 2.2, 3.8 * fl, 0, 0, Math.PI * 2);
        ctx.fill();

        if (Math.random() < 0.045) spawnParticle("ember", t.x, t.y - 2, 3);
      }
      ctx.restore();

      // 3. Smoke & Forge Emitters
      for (const ch of chimneys) {
        if (Math.random() < ch.rate) spawnParticle("smoke", ch.x, ch.y, ch.spread);
        if (ch.sparks && Math.random() < 0.16) spawnParticle("spark", ch.x + 4, ch.y + 18, 4);
      }

      // 4. Active Building VFX Emitters (Construction / Train / Research / Heal)
      for (const b of BUILDING_ORDER) {
        const bx = (b.x / 100) * WORLD_W;
        const by = (b.y / 100) * WORLD_H;
        if (qBuild && qBuild.id === b.id) {
          if (Math.random() < 0.28) spawnParticle("spark", bx, by - 12, 16);
          if (Math.random() < 0.18) spawnParticle("dust", bx, by + 18, 18);
        }
        if (qTrain && qTrain.buildingId === b.id && Math.random() < 0.22) {
          spawnParticle("spark", bx, by - 4, 14);
        }
        if (qRes && b.id === "academy" && Math.random() < 0.24) {
          spawnParticle("arcane", bx, by - 14, 15);
        }
        if (qHeal && b.id === "hospital" && Math.random() < 0.24) {
          spawnParticle("heal", bx, by - 10, 15);
        }
      }

      // 5. Render Pooled Atmospheric Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx + (p.kind === "smoke" ? Math.sin(ts * 0.003 + i) * 0.08 : 0);
        p.y += p.vy;
        p.life -= p.decay;
        if (p.kind === "smoke") p.r += 0.11;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        if (p.kind === "smoke" || p.kind === "dust") {
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.life * (p.kind === "smoke" ? 0.32 : 0.24));
          ctx.fillStyle = p.kind === "smoke" ? "#cbd5e1" : "#e7d3a7";
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const p of particles) {
        if (p.kind === "smoke" || p.kind === "dust") continue;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle =
          p.kind === "ember"
            ? "#fb923c"
            : p.kind === "spark"
              ? "#fde047"
              : p.kind === "arcane"
                ? "#a78bfa"
                : "#4ade80";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 6. Fluttering Tower Flags & Keep Imperial Pennants
      for (let i = 0; i < perimeterFlags.length; i++) {
        const f = perimeterFlags[i];
        drawPennant(ctx, f.x, f.y, f.h, f.col, ts, i * 1.1);
      }
      if ((state.buildings.keep || 1) >= 3) {
        for (let i = 0; i < keepImperialFlags.length; i++) {
          const f = keepImperialFlags[i];
          drawPennant(ctx, f.x, f.y, f.h, f.col, ts, 4.5 + i * 1.2);
        }
      }

      // 7. Treasure & Tier Star Glints
      drawStarGlint(ctx, WORLD_W * 0.358, WORLD_H * 0.432, 6, 0.35 + 0.55 * Math.sin(ts * 0.005));
      drawStarGlint(ctx, WORLD_W * 0.908, WORLD_H * 0.228, 5.2, 0.35 + 0.55 * Math.cos(ts * 0.006));
      if ((state.buildings.keep || 1) >= 6) {
        drawStarGlint(ctx, WORLD_W * 0.448, WORLD_H * 0.155, 7, 0.45 + 0.55 * Math.sin(ts * 0.0055));
        drawStarGlint(ctx, WORLD_W * 0.552, WORLD_H * 0.155, 7, 0.45 + 0.55 * Math.cos(ts * 0.0055));
      }

      // 8. Crystal Fresnel Peace Shield Dome around Royal Keep (clear interior!)
      if (shieldActive) {
        const kx = WORLD_W * 0.5;
        const ky = WORLD_H * 0.175;
        const rx = 148;
        const ry = 104;
        const pulse = 0.85 + 0.15 * Math.sin(ts * 0.004);

        ctx.save();
        ctx.translate(kx, ky);
        ctx.scale(1, ry / rx);
        const dg = ctx.createRadialGradient(0, 0, rx * 0.24, 0, 0, rx);
        dg.addColorStop(0, "rgba(56, 189, 248, 0)");
        dg.addColorStop(0.62, "rgba(56, 189, 248, 0.05)");
        dg.addColorStop(0.88, `rgba(56, 189, 248, ${(0.22 * pulse).toFixed(2)})`);
        dg.addColorStop(1, `rgba(186, 230, 253, ${(0.44 * pulse).toFixed(2)})`);
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(186, 230, 253, 0.75)";
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "rgba(255, 255, 255, 0.52)";
        ctx.lineWidth = 2.4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(0, 0, rx * 0.88, -Math.PI * 0.82, -Math.PI * 0.42);
        ctx.stroke();
        ctx.restore();
      }

      // 9. Soaring valley birds
      ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
      ctx.lineWidth = 1.4;
      for (const b of birds) {
        b.ang += b.spd;
        const bx = b.cx + Math.cos(b.ang) * b.r;
        const by = b.cy + Math.sin(b.ang) * (b.r * 0.42);
        const flap = Math.sin(ts * 0.012 + b.ang * 3) * 2.5;
        ctx.beginPath();
        ctx.moveTo(bx - 4, by + flap);
        ctx.lineTo(bx, by);
        ctx.lineTo(bx + 4, by + flap);
        ctx.stroke();
      }

      // 10. Celebration Shockwave Rings & Twinkling 4-point Sparkles
      for (let i = castleRings.length - 1; i >= 0; i--) {
        const cr = castleRings[i];
        cr.r += cr.speed;
        cr.life -= 0.032;
        if (cr.life <= 0) {
          castleRings.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, cr.life);
        ctx.strokeStyle = cr.color;
        ctx.lineWidth = cr.width;
        ctx.beginPath();
        ctx.ellipse(cr.x, cr.y, cr.r, cr.r * 0.52, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = sparkles.length - 1; i >= 0; i--) {
        const s = sparkles[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.06;
        s.life -= 0.025;
        if (s.life <= 0) {
          sparkles.splice(i, 1);
          continue;
        }
        drawStarGlint(ctx, s.x, s.y, s.size * 2.1, Math.max(0, s.life));
      }

      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  }

  // ===== REALTIME GAME LOOP =====
  let lastSimMs = Date.now();
  function gameTick() {
    const now = Date.now();
    const dtSec = Math.min(5, Math.max(0, (now - lastSimMs) / 1000));
    lastSimMs = now;

    if (dtSec > 0) {
      const rates = getHourlyRates();
      const hrs = dtSec / 3600;
      const cap = getWarehouseCap();

      // 45% flows steadily into stockpile, 55% gathers on building orbs
      state.resources.food = Math.min(cap.food, state.resources.food + rates.food * hrs * 0.45);
      state.resources.wood = Math.min(cap.wood, state.resources.wood + rates.wood * hrs * 0.45);
      state.resources.iron = Math.min(cap.iron, state.resources.iron + rates.iron * hrs * 0.45);
      state.resources.gold = Math.min(cap.gold, state.resources.gold + rates.gold * hrs * 0.45);

      state.pendingHarvest.farm = Math.min(getHarvestCap("farm"), (state.pendingHarvest.farm || 0) + rates.food * hrs * 0.55);
      state.pendingHarvest.sawmill = Math.min(getHarvestCap("sawmill"), (state.pendingHarvest.sawmill || 0) + rates.wood * hrs * 0.55);
      state.pendingHarvest.ironmine = Math.min(getHarvestCap("ironmine"), (state.pendingHarvest.ironmine || 0) + rates.iron * hrs * 0.55);
      state.pendingHarvest.treasury = Math.min(getHarvestCap("treasury"), (state.pendingHarvest.treasury || 0) + rates.gold * hrs * 0.55);
    }

    processQueues(now);
    window.SOK_WORLD?.tick?.(now);
    syncAllUI();

    if (activeModal) {
      const mTime = $("modal-live-time");
      if (mTime) {
        const q =
          activeModal.type === "building"
            ? state.queues.build
            : activeModal.type === "train"
              ? state.queues.train
              : activeModal.type === "academy"
                ? state.queues.research
                : activeModal.type === "army"
                  ? state.queues.heal
                  : null;
        if (q) {
          const remSec = Math.max(0, (q.endAt - now) / 1000);
          mTime.textContent = fmtTime(remSec);
          const instBtn = $("m-instant-btn");
          if (instBtn) {
            const isFree = remSec <= FREE_FINISH_SEC;
            const gCost = getInstantGoldCost(remSec);
            instBtn.className = `btn-cok ${isFree ? "btn-green" : "btn-gold"}`;
            const spn = instBtn.querySelector("span");
            if (spn) spn.textContent = isFree ? "إنهاء مجاني الآن" : `إنهاء فوري (${gCost} ذهب)`;
          }
        }
      }
      const mShield = $("m-shield-countdown");
      if (mShield) {
        const sRem = Math.max(0, Math.floor((state.shieldUntil - now) / 1000));
        mShield.textContent = sRem > 0 ? fmtTime(sRem) : "00:00:00";
      }
    }
  }

  // ===== GLOBAL EVENT BINDINGS =====
  function setupBindings() {
    $("btn-lord-profile").onclick = openProfileModal;
    $("btn-shield-status").onclick = openShieldModal;
    $("btn-recenter").onclick = () => (viewMode === "kingdom" ? window.SOK_WORLD?.centerOnPlayer?.() : recenterCastle());

    document.querySelectorAll(".res-pill[data-res]").forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const key = btn.dataset.res;
        if (openPopoverRes === key) {
          closePopover();
        } else {
          openPopoverRes = key;
          renderResPopover(key);
        }
      };
    });

    document.addEventListener("click", (e) => {
      if (openPopoverRes && !e.target.closest("#res-popover") && !e.target.closest(".res-pill")) {
        closePopover();
      }
    });

    dom.queueStack.addEventListener("click", (e) => {
      const speedBtn = e.target.closest("[data-qact]");
      if (speedBtn) {
        const qType = speedBtn.dataset.qact;
        if (qType === "march" || qType === "raid") {
          window.SOK_WORLD?.onQueueClick?.(qType, speedBtn.dataset.qid);
          return;
        }
        const q = state.queues[qType];
        if (!q) return;
        const remSec = (q.endAt - Date.now()) / 1000;
        if (remSec <= FREE_FINISH_SEC) {
          finishQueueWithGoldOrFree(qType);
        } else if (qType === "build") {
          openBuildingModal(q.id);
        } else if (qType === "train") {
          openTrainModal(q.buildingId);
        } else if (qType === "research") {
          openAcademyModal(TECH_BY_ID[q.techId].branch);
        } else if (qType === "heal") {
          openArmyModal("hospital");
        }
      }
    });

    dom.buildingsLayer.addEventListener("click", (e) => {
      const orb = e.target.closest(".harvest-orb");
      if (orb) {
        e.stopPropagation();
        harvestBuilding(orb.dataset.harvestId);
      }
    });

    $("dock-world").onclick = () => setViewMode(viewMode === "castle" ? "kingdom" : "castle");
    $("dock-army").onclick = () => openArmyModal("army");
    $("dock-research").onclick = () => openAcademyModal();
    $("dock-quests").onclick = openQuestsModal;
    $("dock-bag").onclick = openBagModal;
    $("dock-mail").onclick = () => openMailModal("all");

    dom.modalClose.onclick = closeModal;
    dom.modalBackdrop.addEventListener("click", (e) => {
      if (e.target === dom.modalBackdrop) closeModal();
    });

    window.addEventListener("beforeunload", saveState);
  }

  window.SOK = {
    getState: () => state,
    saveState,
    syncAllUI,
    showToast,
    openModal,
    closeModal,
    refreshActiveModal,
    openArmyModal,
    openShieldModal,
    openMailModal,
    openQuestsModal,
    openBagModal,
    addResources,
    spendRes,
    hasRes,
    getMarchCap,
    getMaxMarches,
    getHospitalCap,
    getTotalTroops,
    getTotalWounded,
    calcPower,
    fmtFull,
    fmtNum,
    fmtTime,
    escapeHtml,
    svgIcon,
    setViewMode,
    getViewMode: () => viewMode,
    isCastleReady: () => {
      const imgs = [dom.castleGround, ...document.querySelectorAll(".building-sprite")].filter(Boolean);
      return imgs.length >= 13 && imgs.every((im) => im.complete && im.naturalWidth > 0);
    },
    TROOP_CATS,
    TROOP_BY_ID,
    ALL_TROOPS,
    RES_META,
    ITEM_DEFS,
    BUILDINGS,
    addMail,
  };

  // ===== BOOTSTRAP =====
  function init() {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
    initBuildingNodes();
    setupCameraControls();
    setupBindings();
    recenterCastle();
    window.SOK_WORLD?.init?.();
    syncAllUI();
    startAmbientCanvas();
    setInterval(gameTick, 250);
    setInterval(saveState, 4000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
