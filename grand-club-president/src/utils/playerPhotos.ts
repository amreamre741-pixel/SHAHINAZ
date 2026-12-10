import AsyncStorage from "@react-native-async-storage/async-storage";
import { formatPlayerName, VERIFIED_PLAYER_WIKI } from "./playerNames";

const PHOTO_CACHE_KEY = "GCP_PHOTO_URL_CACHE_V4";
const PHOTO_PREF_KEY = "GCP_REAL_PHOTOS_ENABLED_V1";

export const WIKI_HEADERS: Record<string, string> = {
  "User-Agent": "GrandClubPresident/10.3 (https://github.com/amreamre741-pixel/SHAHINAZ)",
  Accept: "application/json",
};

export const BUNDLED_FACES = {
  euro_young: require("../../assets/faces/euro_young.jpg") as number,
  latam_1: require("../../assets/faces/latam_1.jpg") as number,
  nordic_1: require("../../assets/faces/nordic_1.jpg") as number,
  med_beard: require("../../assets/faces/med_beard.jpg") as number,
  arab_1: require("../../assets/faces/arab_1.jpg") as number,
  arab_2: require("../../assets/faces/arab_2.jpg") as number,
  africa_1: require("../../assets/faces/africa_1.jpg") as number,
  africa_2: require("../../assets/faces/africa_2.jpg") as number,
  asia_1: require("../../assets/faces/asia_1.jpg") as number,
  asia_2: require("../../assets/faces/asia_2.jpg") as number,
  vet_1: require("../../assets/faces/vet_1.jpg") as number,
  euro_kid: require("../../assets/faces/euro_kid.jpg") as number,
};

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Picks a consistent, nationality-appropriate photorealistic portrait for any player (including 2046+ regens).
 */
export function getBundledPortrait(name: string, nationality: string): number {
  const h = hashStr(name || "player");
  const nat = (nationality || "").trim();

  if (["المغرب", "الجزائر", "تونس", "مصر", "السعودية", "فلسطين", "الأردن", "العراق", "سوريا", "لبنان"].includes(nat)) {
    const pool = [BUNDLED_FACES.arab_1, BUNDLED_FACES.arab_2, BUNDLED_FACES.med_beard];
    return pool[h % pool.length];
  }
  if (["نيجيريا", "السنغال", "غانا", "ساحل العاج", "الكاميرون", "الكونغو", "مالي", "غينيا", "غامبيا", "بوركينا فاسو", "تشاد", "الرأس الأخضر"].includes(nat)) {
    const pool = [BUNDLED_FACES.africa_1, BUNDLED_FACES.africa_2];
    return pool[h % pool.length];
  }
  if (["اليابان", "كوريا الجنوبية", "الصين"].includes(nat)) {
    const pool = [BUNDLED_FACES.asia_1, BUNDLED_FACES.asia_2];
    return pool[h % pool.length];
  }
  if (["البرازيل", "الأرجنتين", "الأوروغواي", "كولومبيا", "الإكوادور", "فنزويلا", "تشيلي", "المكسيك"].includes(nat)) {
    const pool = [BUNDLED_FACES.latam_1, BUNDLED_FACES.euro_young, BUNDLED_FACES.med_beard];
    return pool[h % pool.length];
  }
  if (["ألمانيا", "هولندا", "السويد", "النرويج", "الدنمارك", "فنلندا", "بولندا", "سويسرا", "النمسا", "التشيك", "إنجلترا", "اسكتلندا", "ويلز", "أيرلندا", "بلجيكا"].includes(nat)) {
    const pool = [BUNDLED_FACES.nordic_1, BUNDLED_FACES.euro_kid, BUNDLED_FACES.vet_1, BUNDLED_FACES.euro_young];
    return pool[h % pool.length];
  }
  // Spain, Portugal, Italy, France, Turkey, Greece, Balkans, etc.
  const pool = [BUNDLED_FACES.euro_young, BUNDLED_FACES.med_beard, BUNDLED_FACES.euro_kid, BUNDLED_FACES.vet_1, BUNDLED_FACES.latam_1];
  return pool[h % pool.length];
}

// Curated English Wikipedia titles for real-world stars across all 9 leagues
const REAL_PLAYER_WIKI: Record<string, string> = {
  // Real Madrid / La Liga
  "كيليان مبابي": "Kylian_Mbappé",
  "فينيسيوس جونيور": "Vinícius_Júnior",
  "جود بيلينغهام": "Jude_Bellingham",
  "فيديريكو فالفيردي": "Federico_Valverde",
  "رودريغو": "Rodrygo",
  "تيبو كورتوا": "Thibaut_Courtois",
  "أوريلين تشواميني": "Aurélien_Tchouaméni",
  "إدواردو كامافينغا": "Eduardo_Camavinga",
  "أنطونيو روديغر": "Antonio_Rüdiger",
  "إيدير ميليتاو": "Éder_Militão",
  "داني كارفاخال": "Dani_Carvajal",
  "أردا غولر": "Arda_Güler",
  "إندريك": "Endrick_(footballer,_born_2006)",
  "إبراهيم دياز": "Brahim_Díaz",
  "لوكا مودريتش": "Luka_Modrić",
  "لامين يامال": "Lamine_Yamal",
  "بيدري": "Pedri",
  "رافينيا": "Raphinha",
  "روبرت ليفاندوفسكي": "Robert_Lewandowski",
  "داني أولمو": "Dani_Olmo",
  "غافي": "Gavi_(footballer)",
  "فرينكي دي يونغ": "Frenkie_de_Jong",
  "باو كوبارسي": "Pau_Cubarsí",
  "جول كوندي": "Jules_Koundé",
  "أليخاندرو بالدي": "Alejandro_Balde",
  "رونالد أراوخو": "Ronald_Araújo",
  "مارك أندريه تير شتيغن": "Marc-André_ter_Stegen",
  "خوليان ألفاريز": "Julián_Álvarez",
  "أنطوان غريزمان": "Antoine_Griezmann",
  "يان أوبلاك": "Jan_Oblak",
  "رودريغو دي بول": "Rodrigo_De_Paul",
  "نيكو ويليامز": "Nico_Williams",
  "إيناكي ويليامز": "Iñaki_Williams",
  "ألكسندر سورلوث": "Alexander_Sørloth",
  "تاكيفوسا كوبو": "Takefusa_Kubo",
  "مارتن زوبيميندي": "Martín_Zubimendi",

  // Premier League
  "إيرلينغ هالاند": "Erling_Haaland",
  "رودري": "Rodri_(footballer,_born_1996)",
  "فيل فودين": "Phil_Foden",
  "كيفن دي بروين": "Kevin_De_Bruyne",
  "برناردو سيلفا": "Bernardo_Silva",
  "روبن دياز": "Rúben_Dias",
  "يوشكو غفارديول": "Joško_Gvardiol",
  "عمر مرموش": "Omar_Marmoush",
  "جيريمي دوكو": "Jérémy_Doku",
  "سافينيو": "Savinho",
  "محمد صلاح": "Mohamed_Salah",
  "فيرجيل فان دايك": "Virgil_van_Dijk",
  "أليسون بيكر": "Alisson_Becker",
  "ترينت ألكسندر أرنولد": "Trent_Alexander-Arnold",
  "أليكسيس ماك أليستر": "Alexis_Mac_Allister",
  "دومينيك سوبوسلاي": "Dominik_Szoboszlai",
  "ريان غرافينبيرش": "Ryan_Gravenberch",
  "لويس دياز": "Luis_Díaz_(Colombian_footballer)",
  "كودي غاكبو": "Cody_Gakpo",
  "إبراهيما كوناتي": "Ibrahima_Konaté",
  "بوكايو ساكا": "Bukayo_Saka",
  "مارتن أوديجارد": "Martin_Ødegaard",
  "ديكلان رايس": "Declan_Rice",
  "ويليام ساليبا": "William_Saliba",
  "غابرييل ماغالهايس": "Gabriel_Magalhães",
  "كاي هافيرتز": "Kai_Havertz",
  "غابرييل جيسوس": "Gabriel_Jesus",
  "غابرييل مارتينيلي": "Gabriel_Martinelli",
  "كول بالمر": "Cole_Palmer",
  "مويسيس كايسيدو": "Moisés_Caicedo",
  "إنزو فرنانديز": "Enzo_Fernández",
  "مارك كوكوريا": "Marc_Cucurella",
  "برونو فيرنانديز": "Bruno_Fernandes",
  "ماركوس راشفورد": "Marcus_Rashford",
  "أليخاندرو غارناتشو": "Alejandro_Garnacho",
  "سون هيونغ مين": "Son_Heung-min",
  "ألكسندر إيزاك": "Alexander_Isak",
  "برونو غيماريش": "Bruno_Guimarães",
  "ساندرو تونالي": "Sandro_Tonali",
  "أنتوني غوردون": "Anthony_Gordon",
  "أولي واتكينز": "Ollie_Watkins",

  // Serie A
  "لاوتارو مارتينيز": "Lautaro_Martínez",
  "نيكولو باريلا": "Nicolò_Barella",
  "أليساندرو باستوني": "Alessandro_Bastoni",
  "فيديريكو ديماركو": "Federico_Dimarco",
  "هاكان تشالهان أوغلو": "Hakan_Çalhanoğlu",
  "ماركوس تورام": "Marcus_Thuram",
  "رافاييل لياو": "Rafael_Leão",
  "ثيو هيرنانديز": "Theo_Hernandez",
  "كريستيان بوليسيتش": "Christian_Pulisic",
  "تيجاني ريندرز": "Tijjani_Reijnders",
  "دوشان فلاهوفيتش": "Dušan_Vlahović",
  "كينان يلديز": "Kenan_Yıldız",
  "بريمر": "Gleison_Bremer",
  "روميلو لوكاكو": "Romelu_Lukaku",
  "سكوت مكتوميناي": "Scott_McTominay",
  "باولو ديبالا": "Paulo_Dybala",
  "أديمولا لوكمان": "Ademola_Lookman",
  "ماتيو ريتيغي": "Mateo_Retegui",

  // Ligue 1 & Bundesliga
  "عثمان ديمبيلي": "Ousmane_Dembélé",
  "أشرف حكيمي": "Achraf_Hakimi",
  "خفيتشا كفاراتسخيليا": "Khvicha_Kvaratskhelia",
  "فيتينيا": "Vitinha_(footballer,_born_February_2000)",
  "جواو نيفيز": "João_Neves",
  "نونو مينديش": "Nuno_Mendes_(footballer,_born_2002)",
  "برادلي باركولا": "Bradley_Barcola",
  "وارن زائير إيمري": "Warren_Zaïre-Emery",
  "ديزيري دوي": "Désiré_Doué",
  "ماركينيوس": "Marquinhos",
  "هاري كين": "Harry_Kane",
  "جمال موسيالا": "Jamal_Musiala",
  "جوشوا كيميتش": "Joshua_Kimmich",
  "ألفونسو ديفيز": "Alphonso_Davies",
  "مايكل أوليسيه": "Michael_Olise",
  "مانويل نوير": "Manuel_Neuer",
  "فلوريان فيرتز": "Florian_Wirtz",
  "أليكس غريمالدو": "Álex_Grimaldo",
  "جيريمي فريمبونغ": "Jeremie_Frimpong",
  "جوناثان تاه": "Jonathan_Tah",
  "سيرهو غيراسي": "Serhou_Guirassy",
  "كريم أديمي": "Karim_Adeyemi",
  "نيكو شلوتربيك": "Nico_Schlotterbeck",
  "تشافي سيمونز": "Xavi_Simons",
  "بنجامين سيسكو": "Benjamin_Šeško",

  // Portugal / Netherlands / Turkey / Belgium / Legends
  "فيكتور غيوكيريس": "Viktor_Gyökeres",
  "ديوغو كوستا": "Diogo_Costa_(footballer)",
  "أنطونيو سيلفا": "António_Silva_(footballer)",
  "غونسالو إيناسيو": "Gonçalo_Inácio",
  "فيكتور أوسيمين": "Victor_Osimhen",
  "ماورو إيكاردي": "Mauro_Icardi",
  "يوسف النصيري": "Youssef_En-Nesyri",
  "إدين دجيكو": "Edin_Džeko",
  "تشيرو إيموبيلي": "Ciro_Immobile",
  "رافا سيلفا": "Rafa_Silva",
  "يوهان باكايوكو": "Johan_Bakayoko",
  "نوا لانغ": "Noa_Lang",
  "سيمون مينيوليه": "Simon_Mignolet",
  "هانز فاناكن": "Hans_Vanaken",
  "كاسبر دولبرغ": "Kasper_Dolberg",
  "ليونيل ميسي": "Lionel_Messi",
  "كريستيانو رونالدو": "Cristiano_Ronaldo",
  "نيمار": "Neymar",
  "كريم بنزيما": "Karim_Benzema",
  "سالم الدوسري": "Salem_Al-Dawsari",
  "رياض محرز": "Riyad_Mahrez",
  "نغولو كانتي": "N'Golo_Kanté",
};

let realPhotosEnabled = true;
const listeners = new Set<() => void>();
const urlCache = new Map<string, string | null>();
const inflight = new Map<string, Promise<string | null>>();
let cacheLoaded = false;

export function isRealPhotosEnabled(): boolean {
  return realPhotosEnabled;
}

export function subscribePhotoSettings(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export async function loadPhotoPreferences(): Promise<boolean> {
  try {
    const pref = await AsyncStorage.getItem(PHOTO_PREF_KEY);
    if (pref !== null) realPhotosEnabled = pref === "1";
    if (!cacheLoaded) {
      cacheLoaded = true;
      const raw = await AsyncStorage.getItem(PHOTO_CACHE_KEY);
      if (raw) {
        const obj = JSON.parse(raw) as Record<string, string>;
        for (const [k, v] of Object.entries(obj)) {
          if (typeof v === "string" && v.startsWith("http")) urlCache.set(k, v);
        }
      }
    }
  } catch {}
  return realPhotosEnabled;
}

export async function setRealPhotosEnabled(enabled: boolean): Promise<void> {
  realPhotosEnabled = enabled;
  try {
    await AsyncStorage.setItem(PHOTO_PREF_KEY, enabled ? "1" : "0");
  } catch {}
  listeners.forEach((fn) => fn());
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
function schedulePersistCache() {
  if (saveTimer) return;
  saveTimer = setTimeout(async () => {
    saveTimer = null;
    try {
      const obj: Record<string, string> = {};
      let count = 0;
      for (const [k, v] of urlCache.entries()) {
        if (v && count < 180) {
          obj[k] = v;
          count++;
        }
      }
      await AsyncStorage.setItem(PHOTO_CACHE_KEY, JSON.stringify(obj));
    } catch {}
  }, 2000);
}

export function getCachedRealPhoto(name: string): string | null | undefined {
  return urlCache.get(name.trim());
}

export function hasRealPhotoMapping(name: string): boolean {
  return Boolean(REAL_PLAYER_WIKI[name.trim()]);
}

async function fetchWikiSummaryThumb(
  lang: "en" | "ar",
  title: string,
  verifyFootballer: boolean
): Promise<string | null> {
  try {
    const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
    const res = await fetch(url, { headers: WIKI_HEADERS });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      type?: string;
      description?: string;
      extract?: string;
      thumbnail?: { source?: string };
    };
    if (data?.type === "disambiguation") return null;
    const thumb = data?.thumbnail?.source || null;
    if (!thumb) return null;
    if (verifyFootballer) {
      const text = `${data.description || ""} ${data.extract || ""}`;
      if (lang === "ar") {
        if (!/(كرة قدم|لاعب|حارس|نادي|منتخب)/.test(text)) return null;
      } else {
        if (!/(footballer|soccer|goalkeeper|striker|midfielder|defender)/i.test(text)) return null;
      }
    }
    return thumb;
  } catch {
    return null;
  }
}

const LEGEND_WIKI_TITLES: Record<string, string> = {
  "Ronaldo Nazário": "Ronaldo_(Brazilian_footballer)",
  "Lionel Messi": "Lionel_Messi",
  "Cristiano Ronaldo": "Cristiano_Ronaldo",
  "Pelé": "Pelé",
  "Diego Maradona": "Diego_Maradona",
  "Johan Cruyff": "Johan_Cruyff",
  "Marco van Basten": "Marco_van_Basten",
  "Ronaldinho": "Ronaldinho",
  "Thierry Henry": "Thierry_Henry",
  "Alessandro Del Piero": "Alessandro_Del_Piero",
  "Zlatan Ibrahimović": "Zlatan_Ibrahimović",
  "Neymar Jr": "Neymar",
  "Zinedine Zidane": "Zinedine_Zidane",
  "Andrés Iniesta": "Andrés_Iniesta",
  "Xavi Hernández": "Xavi",
  "Kaká": "Kaká",
  "Andrea Pirlo": "Andrea_Pirlo",
  "Patrick Vieira": "Patrick_Vieira",
  "Lothar Matthäus": "Lothar_Matthäus",
  "Luka Modrić": "Luka_Modrić",
  "Steven Gerrard": "Steven_Gerrard",
  "Paolo Maldini": "Paolo_Maldini",
  "Franz Beckenbauer": "Franz_Beckenbauer",
  "Sergio Ramos": "Sergio_Ramos",
  "Alessandro Nesta": "Alessandro_Nesta",
  "Fabio Cannavaro": "Fabio_Cannavaro",
  "Roberto Carlos": "Roberto_Carlos",
  "Cafu": "Cafu",
  "Philipp Lahm": "Philipp_Lahm",
  "Lev Yashin": "Lev_Yashin",
  "Oliver Kahn": "Oliver_Kahn",
  "Gianluigi Buffon": "Gianluigi_Buffon",
  "Iker Casillas": "Iker_Casillas",
  "Manuel Neuer": "Manuel_Neuer",
};

export async function fetchRealPlayerPhoto(name: string): Promise<string | null> {
  const key = name.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();
  if (!realPhotosEnabled || !key) return null;
  if (urlCache.has(key)) return urlCache.get(key) ?? null;

  const existing = inflight.get(key);
  if (existing) return existing;

  const task = (async (): Promise<string | null> => {
    try {
      const enTitle = LEGEND_WIKI_TITLES[key] || VERIFIED_PLAYER_WIKI[key] || REAL_PLAYER_WIKI[key];
      let thumb: string | null = null;

      // 1. Verified English Wikipedia title (470+ real stars + all 34 Legends)
      if (enTitle) {
        thumb = await fetchWikiSummaryThumb("en", enTitle, false);
      }

      // 2. English Wikipedia using English display name (with footballer verification)
      if (!thumb) {
        const enName = formatPlayerName(key);
        if (enName && enName !== enTitle?.replace(/_/g, " ")) {
          thumb = await fetchWikiSummaryThumb("en", enName.replace(/\s+/g, "_"), true);
        }
      }

      // 3. Arabic Wikipedia exact Arabic name (with footballer verification)
      if (!thumb) {
        thumb = await fetchWikiSummaryThumb("ar", key, true);
      }

      // 4. Arabic Wikipedia footballer disambiguation fallback
      if (!thumb) {
        thumb = await fetchWikiSummaryThumb("ar", `${key}_(لاعب_كرة_قدم)`, true);
      }

      urlCache.set(key, thumb);
      if (thumb) schedulePersistCache();
      return thumb;
    } catch {
      return null;
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, task);
  return task;
}
