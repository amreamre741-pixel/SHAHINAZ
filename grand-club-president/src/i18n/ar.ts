export const ar = {
  appNameEn: "Grand Club President",
  appSubtitleAr: "محاكاة مالك ورئيس نادي كرة القدم",
  versionTag: "v1.0 · الدوري الإسباني الممتاز وكأس إسبانيا 🇪🇸",
  mainMenu: {
    newCareer: "مسيرة رئاسية جديدة",
    continueCareer: "استكمال المسيرة المحفوظة",
    settings: "الإعدادات واللغة",
    roadmap: "الدوريات القادمة",
    roadmapDesc: "قريباً: الإنجليزي، الإيطالي، الألماني، الفرنسي، ودوري الأبطال 🌍",
    languageNote: "العربية (مفعّلة) · الإنجليزية والفرنسية قريباً",
  },
  clubSelect: {
    title: "اختر النادي الذي ستمتلكه",
    subtitle: "الدوري الإسباني الدرجة الأولى · 20 نادياً",
    featured: "العمالقة (الأكثر اختياراً)",
    allClubs: "باقي أندية الدوري الإسباني",
    budget: "الميزانية",
    stadium: "الصطاد",
    squadOvr: "قوة الفريق",
    coach: "المدرب",
    startBtn: "تولّي رئاسة النادي",
    back: "رجوع",
  },
  tabs: {
    dashboard: "المكتب",
    squad: "الفريق",
    transfers: "السوق",
    facilities: "المنشآت",
    league: "الدوري",
  },
  sim: {
    day: "+ يوم",
    week: "+ أسبوع",
    month: "+ شهر",
    nextSeason: "بدء الموسم الجديد 🏆",
  },
  positions: {
    ALL: "الكل",
    GK: "حارس",
    DEF: "دفاع",
    MID: "وسط",
    FWD: "هجوم",
  },
  facilities: {
    stadium: { name: "الملعب (الصطاد)", desc: "يزيد سعة الجماهير ومداخيل التذاكر في كل مباراة على أرضك" },
    training: { name: "مركز التدريب", desc: "يسرّع تطور تقييم اللاعبين الشباب ويحسّن اللياقة" },
    youth: { name: "أكاديمية الشباب", desc: "تخرّج مواهب إسبانية شابة للفريق الأول كل موسم" },
    medical: { name: "المركز الطبي", desc: "يقلل الإصابات ويسرّع عودة اللاعبين المصابين" },
    marketing: { name: "التسويق والمتجر", desc: "يرفع شعبية النادي ومداخيل الرعاة والقمصان أسبوعياً" },
  },
} as const;

export type TranslationKeys = typeof ar;
