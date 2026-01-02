import { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";

/* =========================
   Licensed images (opt-in)
   ========================= */

type LicensedImage = {
  url: string;
  author: string;
  source: string;
  license: string;
};

const LICENSED_PAMELA_IMAGES: LicensedImage[] = [
  {
    url: "/banners/Pamela_Anderson_Cannes_2017.jpg",
    author: "Georges Biard",
    source: "https://commons.wikimedia.org/wiki/File:Pamela_Anderson_Cannes_2017.jpg",
    license: "CC BY-SA 3.0"
  },
  {
    url: "/banners/Pamela_Anderson1.jpg",
    author: "—",
    source: "Internal licensed asset",
    license: "Internal use / licensed"
  },
  {
    url: "/banners/AV0A6273_Pamela_Anderson.jpg",
    author: "—",
    source: "Internal licensed asset",
    license: "Internal use / licensed"
  }
];

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/* =========================
   Responsive helper
   ========================= */

function useIsMobile(breakpointPx = 860) {
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < breakpointPx);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < breakpointPx);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [breakpointPx]);

  return isMobile;
}

/* =========================
   Map helpers
   ========================= */

type Pos = [number, number];

const DEFAULT_QUERY = "Helsinki";
const DEFAULT_POS: Pos = [60.1699, 24.9384];

function FlyTo({ pos, zoom = 10 }: { pos: Pos; zoom?: number }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo(pos, zoom, { duration: 0.8 });
  }, [map, pos, zoom]);
  return null;
}

/* =========================
   API helpers
   ========================= */

async function geocode(place: string) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    place
  )}&count=1&language=fi&format=json`;

  const res = await fetch(url);
  if (!res.ok) throw new Error("Paikan haku epäonnistui");

  const data = await res.json();
  const hit = data?.results?.[0];
  if (!hit) throw new Error("Paikkaa ei löytynyt");

  const name = [hit.name, hit.admin1, hit.country].filter(Boolean).join(", ");
  return { name, lat: hit.latitude as number, lon: hit.longitude as number };
}

type Weather = {
  timezone?: string;
  current?: {
    time?: string;
    temperature_2m?: number;
    precipitation?: number;
    wind_speed_10m?: number;
  };
  daily?: {
    time?: string[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_sum?: number[];
  };
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    precipitation?: number[];
    wind_speed_10m?: number[];
  };
};

async function fetchWeather(lat: number, lon: number): Promise<Weather> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,precipitation,wind_speed_10m&hourly=temperature_2m,precipitation,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto&windspeed_unit=ms`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Säädatan haku epäonnistui");
  return res.json();
}

/* =========================
   Formatting helpers
   ========================= */

function fmtTemp(v?: number) {
  return typeof v === "number" ? `${Math.round(v)}°C` : "–";
}
function fmtMm(v?: number) {
  return typeof v === "number" ? `${v.toFixed(1)} mm` : "–";
}
function fmtMs(v?: number) {
  return typeof v === "number" ? `${Math.round(v)} m/s` : "–";
}
function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}
function pad2(n: number) {
  return String(n).padStart(2, "0");
}
function hourLabelFromISO(iso: string) {
  const h = Number(iso.slice(11, 13));
  return `${pad2(h)}–${pad2((h + 1) % 24)}`;
}

/* =========================
   Deterministic-ish random
   ========================= */

function hashString(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function seededPick<T>(arr: T[], seed: string) {
  if (!arr.length) return null as any;
  const h = hashString(seed);
  const idx = h % arr.length;
  return arr[idx];
}

/* =========================
   Mood dictionary
   ========================= */

type MoodBucket =
  | "DRY_CALM"
  | "DRY_WINDY"
  | "LIGHT_RAIN"
  | "HEAVY_RAIN"
  | "FREEZE_CALM"
  | "FREEZE_WIND"
  | "COOL_DRY"
  | "WARM_UNSTABLE"
  | "HOT_CALM"
  | "WILD_SWING";

const MOODS: Record<MoodBucket, string[]> = {
  DRY_CALM: [
    "Ilma on hiljaa, eikä maailma vaadi vastausta.",
    "Tyyni päivä – vesi muistaa enemmän kuin kertoo.",
    "Kaikki on paikallaan, eikä mikään kiirehdi.",
    "Sää ei liiku, ja siksi mieli ehtii mukaan.",
    "Hiljaisuus kantaa – tänään se riittää.",
    "Järvi seisoo, taivas kuuntelee.",
    "Sellainen keli, jossa ei tarvitse valita suuntaa."
  ],
  DRY_WINDY: [
    "Tuuli kulkee vapaana, eikä kysy neuvoa.",
    "Ilma on kirkas, mutta vastaa vain liikkeellä.",
    "Tuuli vie sanat, mutta jättää tarkoituksen.",
    "Sää ei ole lempeä, mutta se on rehellinen.",
    "Vastavirta opettaa kulkemaan.",
    "Kaikki ei ole vastassa – mutta mikään ei kanna.",
    "Tuuli muistaa reitin, vaikka ihminen epäröi."
  ],
  LIGHT_RAIN: [
    "Vesi tulee hiljaa, kuin vanha ajatus.",
    "Tihku ei käske, se ehdottaa.",
    "Sade käy kuin muisto, jota ei torjuta.",
    "Taivas ei avaa itseään, vain hengittää.",
    "Keli kastaa kevyesti, muttei vie.",
    "Sade ei vielä vaadi päätöstä.",
    "Vesi liikkuu, mutta maa pysyy."
  ],
  HEAVY_RAIN: [
    "Taivas puhuu nyt täydellä äänellä.",
    "Vesi ei kysy, se ottaa.",
    "Sade tekee työnsä loppuun.",
    "Maailma huuhtoutuu, halusit tai et.",
    "Tänään ei kuljeta kevyesti.",
    "Vesi vie vanhaa mennessään.",
    "Sade sulkee reittejä ja avaa toisia."
  ],
  FREEZE_CALM: [
    "Pakkanen seisoo, eikä liiku turhaan.",
    "Ilma on kova, mutta oikeudenmukainen.",
    "Kylmyys ei uhkaa – se vain on.",
    "Talvi katsoo suoraan, eikä väistä.",
    "Jää kantaa, jos osaat kuunnella.",
    "Hiljainen kylmyys terävöittää maailman.",
    "Pakkasessa kaikki ylimääräinen putoaa pois."
  ],
  FREEZE_WIND: [
    "Kylmä ja tuuli kulkevat yhdessä.",
    "Ilma puree, eikä tee poikkeuksia.",
    "Talvi näyttää voimansa ilman korotuksia.",
    "Tänään keho muistaa olevansa elossa.",
    "Tuuli syventää kylmyyden.",
    "Keli ei ole vihamielinen – se on välinpitämätön.",
    "Pakkanen ei neuvottele, tuuli varmistaa."
  ],
  COOL_DRY: [
    "Ilma on kirkas ja avoin.",
    "Viileys kantaa ajatusta pidemmälle.",
    "Kevyt kylmyys selkeyttää.",
    "Sää ei lupaa helppoa, mutta antaa tilaa.",
    "Päivä, jossa liike on mahdollista.",
    "Ilma on nuori, vaikka vuosi ei olisi.",
    "Tänään voi kulkea."
  ],
  WARM_UNSTABLE: [
    "Lämpö houkuttelee, mutta ei lupaa pysyä.",
    "Ilma on pehmeä, mutta ei luotettava.",
    "Kesä käy ovella, muttei jää.",
    "Lämmin hetki, jonka ympärillä varjo liikkuu.",
    "Sää kantaa kahta tahtoa.",
    "Hyvä hetki, mutta pidä silmät auki.",
    "Lämpö on totta – sade vain odottaa."
  ],
  HOT_CALM: [
    "Ilma seisoo ja aika hidastuu.",
    "Helle ei kiirehdi.",
    "Kesä on nyt painava ja täysi.",
    "Liike vähenee, mutta olemassaolo tihenee.",
    "Aurinko pitää kaiken paikallaan.",
    "Tänään ei tehdä, tänään ollaan.",
    "Helle sulkee kiireen ulos."
  ],
  WILD_SWING: [
    "Päivä ei pysy yhdessä muodossa.",
    "Aamu ja ilta eivät tunne toisiaan.",
    "Sää vaihtaa askeleen kesken matkan.",
    "Tänään kuljetaan kerroksittain.",
    "Ilma elää omaa tarinaansa.",
    "Päivä tekee monta käännöstä.",
    "Mikään hetki ei lupaa seuraavaa."
  ]
};

/* =========================
   Classification rules
   ========================= */

function classifyWeather(w: Weather) {
  const tNow = w.current?.temperature_2m;
  const pNow = w.current?.precipitation ?? 0;
  const wsNow = w.current?.wind_speed_10m;

  const tMax = w.daily?.temperature_2m_max?.[0];
  const tMin = w.daily?.temperature_2m_min?.[0];
  const pDay = w.daily?.precipitation_sum?.[0] ?? 0;

  const swing =
    typeof tMax === "number" && typeof tMin === "number" ? Math.abs(tMax - tMin) : null;

  const rainMm = Math.max(pDay, pNow ?? 0);

  const isDry = rainMm === 0;
  const isLightRain = rainMm > 0 && rainMm < 5;
  const isHeavyRain = rainMm >= 5;

  const isFreezing =
    typeof tNow === "number" ? tNow <= 0 : typeof tMin === "number" ? tMin <= 0 : false;
  const isHardFreeze =
    typeof tNow === "number" ? tNow <= -10 : typeof tMin === "number" ? tMin <= -10 : false;

  const wind = typeof wsNow === "number" ? wsNow : null;
  const calm = wind !== null ? wind < 5 : false;
  const windy = wind !== null ? wind >= 6 : false;
  const veryWindy = wind !== null ? wind >= 10 : false;

  const warm =
    typeof tNow === "number" ? tNow >= 16 : typeof tMax === "number" ? tMax >= 16 : false;
  const hot =
    typeof tNow === "number" ? tNow >= 23 : typeof tMax === "number" ? tMax >= 23 : false;

  const wildSwing = swing !== null ? swing >= 10 : false;

  return {
    tNow,
    pNow,
    wsNow,
    tMax,
    tMin,
    pDay,
    swing,
    isDry,
    isLightRain,
    isHeavyRain,
    isFreezing,
    isHardFreeze,
    calm,
    windy,
    veryWindy,
    warm,
    hot,
    wildSwing
  };
}

function pickMoodBucket(c: ReturnType<typeof classifyWeather>): MoodBucket {
  if (c.wildSwing) return "WILD_SWING";
  if (c.isHeavyRain) return "HEAVY_RAIN";
  if (c.isLightRain) return "LIGHT_RAIN";

  if (c.isHardFreeze && c.calm) return "FREEZE_CALM";
  if (c.isFreezing && c.windy) return "FREEZE_WIND";
  if (c.hot && c.calm) return "HOT_CALM";
  if (c.warm && !c.isDry) return "WARM_UNSTABLE";
  if (c.warm && c.isDry && c.windy) return "DRY_WINDY";
  if (c.isDry && c.windy) return "DRY_WINDY";
  if (c.isDry && c.calm) return "DRY_CALM";

  if (c.isDry) return "COOL_DRY";
  return "COOL_DRY";
}

function moodFromWeather(w: Weather, placeKey: string) {
  const c = classifyWeather(w);
  const bucket = pickMoodBucket(c);
  const options = MOODS[bucket];

  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = pad2(today.getMonth() + 1);
  const dd = pad2(today.getDate());
  const seed = `${yyyy}-${mm}-${dd}|${placeKey}|${bucket}`;

  let picked = seededPick(options, seed);

  const storageKey = `mood_last_${placeKey}_${bucket}`;
  const last = localStorage.getItem(storageKey);
  if (last && options.length > 1 && picked === last) {
    const idx = options.indexOf(picked);
    picked = options[(idx + 1) % options.length];
  }
  localStorage.setItem(storageKey, picked);

  return { bucket, text: picked, c };
}

/* =========================
   Best hour today
   - Prefer 08–21
   - Fishing bonus
   ========================= */

type BestHour = {
  iso: string;
  label: string;
  temp?: number;
  rain?: number;
  wind?: number;
  reason: string;
};

function bestHourToday(w: Weather): BestHour | null {
  const times = w.hourly?.time;
  const temps = w.hourly?.temperature_2m;
  const rains = w.hourly?.precipitation;
  const winds = w.hourly?.wind_speed_10m;

  if (!times?.length || !temps?.length || !rains?.length || !winds?.length) return null;

  const hourOf = (iso: string) => Number(iso.slice(11, 13));

  const dayKey = times[0].slice(0, 10);
  const dayIdxs: number[] = [];
  for (let i = 0; i < times.length; i++) {
    if (times[i].startsWith(dayKey)) dayIdxs.push(i);
  }
  const idxsAll = dayIdxs.length ? dayIdxs : times.map((_, i) => i);

  const idxsHuman = idxsAll.filter((i) => {
    const h = hourOf(times[i]);
    return h >= 8 && h <= 21;
  });

  const idxs = idxsHuman.length ? idxsHuman : idxsAll;

  let bestI = idxs[0];
  let bestScore = -Infinity;
  let bestExplain = "";

  for (const i of idxs) {
    const t = temps[i] ?? 0;
    const r = rains[i] ?? 0;
    const ws = winds[i] ?? 0;

    const tScore = clamp((t - 5) / 20, 0, 1);
    const rPenalty = clamp(r / 3, 0, 1);
    const wPenalty = clamp((ws - 2) / 10, 0, 1);

    let score = tScore * 1.2 - rPenalty * 1.6 - wPenalty * 0.8;

    const fishable = r <= 0.2 && ws <= 6;
    if (fishable) score += 0.25;

    const parts: string[] = [];
    parts.push(r > 0.2 ? "vähemmän sadetta" : "ei sadetta");
    parts.push(ws >= 8 ? "tuulta on" : "tuuli rauhallisempi");
    parts.push("lämpö parempi");
    if (fishable) parts.push("🎣 siima vois jopa pysyä kurissa");

    const explain = parts.join(" · ");

    if (score > bestScore) {
      bestScore = score;
      bestI = i;
      bestExplain = explain;
    }
  }

  const iso = times[bestI];

  return {
    iso,
    label: hourLabelFromISO(iso),
    temp: temps[bestI],
    rain: rains[bestI],
    wind: winds[bestI],
    reason: bestExplain || "hyvä kokonaisuus"
  };
}

/* =========================
   Decision engine
   ========================= */

type Decision = {
  verdict: "Kyllä" | "Ehkä" | "Ei";
  title: string;
  reasons: string[];
};

function decisionFromWeather(w: Weather): Decision {
  const c = classifyWeather(w);
  const reasons: string[] = [];

  if (c.isHeavyRain) {
    return {
      verdict: "Ei",
      title: "Kannattaako tänään ulkoilla?",
      reasons: ["Kunnon sade pitää pintansa.", "Tänään on parempi olla suojassa kuin sankari."]
    };
  }

  if (c.isLightRain) reasons.push("Kevyttä sadetta tai tihkua on luvassa.");
  else if (c.isDry) reasons.push("Kuivaa – taivas ei ainakaan kastele.");

  if (typeof c.wsNow === "number") {
    if (c.wsNow >= 12) reasons.push("Tuuli on kova, se syö fiilistä ja lämpöä.");
    else if (c.wsNow >= 8) reasons.push("Tuuli on napakka – pukeudu sen mukaan.");
    else if (c.wsNow <= 3) reasons.push("Tuuli on heikko, ulkona on helpompi hengittää.");
  }

  const t = c.tNow ?? c.tMax ?? null;
  if (typeof t === "number") {
    if (t <= -10) reasons.push("Pakkanen on selkeä – varustaudu kunnolla.");
    else if (t <= 0) reasons.push("Kylmää on, mutta mahdollista.");
    else if (t >= 23) reasons.push("Helle – varjo ja juoma mukaan.");
    else if (t >= 16) reasons.push("Lämmintä – ulkona on helppo olla.");
    else if (t <= 8) reasons.push("Viileää – kerrokset toimii.");
  }

  if (c.isLightRain && c.veryWindy) {
    return { verdict: "Ei", title: "Kannattaako tänään ulkoilla?", reasons: [...reasons, "Yhdistelmä on turhan ilkeä."] };
  }

  if (c.isLightRain || (typeof t === "number" && t <= 0) || c.veryWindy) {
    return { verdict: "Ehkä", title: "Kannattaako tänään ulkoilla?", reasons: [...reasons, "Lyhyesti tai oikealla varustuksella."] };
  }

  return { verdict: "Kyllä", title: "Kannattaako tänään ulkoilla?", reasons: [...reasons, "Hyvä päivä tehdä asioita ulkona."] };
}

/* =========================
   App
   ========================= */

export default function App() {
  const isMobile = useIsMobile(860);

  // Opt-in Pamela: nothing loaded until user clicks
  const [pamelaImage, setPamelaImage] = useState<LicensedImage | null>(null);

  const [query, setQuery] = useState(DEFAULT_QUERY);
  const [label, setLabel] = useState("Helsinki, Finland");
  const [pos, setPos] = useState<Pos>(DEFAULT_POS);
  const [weather, setWeather] = useState<Weather | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function runSearch(e?: React.FormEvent) {
    e?.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setError("");

    try {
      const loc = await geocode(query);
      setLabel(loc.name);

      const newPos: Pos = [loc.lat, loc.lon];
      setPos(newPos);

      const w = await fetchWeather(loc.lat, loc.lon);
      setWeather(w);
    } catch (err: any) {
      setError(err?.message || "Jokin meni pieleen");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    runSearch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const todayTemp = weather?.current?.temperature_2m;
  const todayRain = weather?.daily?.precipitation_sum?.[0];
  const nowWind = weather?.current?.wind_speed_10m;

  const next5 = useMemo(() => {
    const d = weather?.daily;
    if (!d?.time?.length) return [];
    return d.time.slice(0, 5).map((date, i) => ({
      date,
      tmin: d.temperature_2m_min?.[i],
      tmax: d.temperature_2m_max?.[i],
      rain: d.precipitation_sum?.[i]
    }));
  }, [weather]);

  const placeKey = useMemo(() => label.replace(/\s+/g, "_"), [label]);

  const mood = useMemo(() => {
    if (!weather) return null;
    return moodFromWeather(weather, placeKey);
  }, [weather, placeKey]);

  const best = useMemo(() => {
    if (!weather) return null;
    return bestHourToday(weather);
  }, [weather]);

  const decision = useMemo(() => {
    if (!weather) return null;
    return decisionFromWeather(weather);
  }, [weather]);

  function onAskPamela() {
    // Only now do we pick and show a random image (browser will load it when rendered)
    setPamelaImage(pickRandom(LICENSED_PAMELA_IMAGES));
  }

  return (
    <div
      style={{
        padding: isMobile ? 12 : 16,
        fontFamily: "system-ui",
        maxWidth: 1200,
        margin: "0 auto"
      }}
    >
      <h1 style={{ margin: "8px 0 12px 0" }}>Sääkartta</h1>

      {/* Search */}
      <form
        onSubmit={runSearch}
        style={{
          display: "flex",
          gap: 8,
          maxWidth: 560,
          flexDirection: isMobile ? "column" : "row"
        }}
      >
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Kirjoita paikka (esim. Hyvinkää)"
          style={{
            flex: 1,
            padding: 10,
            borderRadius: 12,
            border: "1px solid #ccc",
            width: "100%"
          }}
        />
        <button
          type="submit"
          disabled={loading}
          style={{
            padding: "10px 14px",
            borderRadius: 12,
            width: isMobile ? "100%" : "auto",
            cursor: loading ? "not-allowed" : "pointer"
          }}
        >
          {loading ? "Haetaan…" : "Hae"}
        </button>
      </form>

      {error ? <p style={{ color: "crimson", marginTop: 10 }}>{error}</p> : null}

      {/* TOP CARDS */}
      <div
        style={{
          marginTop: 12,
          display: "grid",
          gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr 1fr",
          gap: 12
        }}
      >
        {/* Decision */}
        <div style={{ border: "1px solid #ddd", borderRadius: 16, padding: 12 }}>
          <div style={{ opacity: 0.75, fontSize: 12 }}>📍 {label}</div>
          <h2 style={{ margin: "6px 0 8px 0" }}>{decision?.title ?? "Kannattaako tänään ulkoilla?"}</h2>
          <div style={{ fontSize: 26, fontWeight: 800 }}>
            {decision ? (decision.verdict === "Kyllä" ? "✅ Kyllä" : decision.verdict === "Ehkä" ? "😐 Ehkä" : "❌ Ei") : "Haetaan…"}
          </div>
          <div style={{ marginTop: 8, display: "grid", gap: 6 }}>
            {(decision?.reasons ?? ["Haetaan…"]).slice(0, 3).map((r, i) => (
              <div key={i} style={{ opacity: 0.9 }}>
                • {r}
              </div>
            ))}
          </div>
        </div>

        {/* Best hour */}
        <div style={{ border: "1px solid #ddd", borderRadius: 16, padding: 12 }}>
          <div style={{ opacity: 0.75, fontSize: 12 }}>⏳ Paras hetki tänään</div>
          <div style={{ fontSize: 36, fontWeight: 900, marginTop: 6 }}>
            {best ? `klo ${best.label}` : "—"}
          </div>
          <div style={{ marginTop: 6, opacity: 0.85 }}>
            {best ? best.reason : "Haetaan tuntiennustetta…"}
          </div>
          <div style={{ marginTop: 10, opacity: 0.8, fontSize: 13 }}>
            {best ? (
              <>
                {fmtTemp(best.temp)} · sade {fmtMm(best.rain)} · tuuli {fmtMs(best.wind)}
              </>
            ) : (
              " "
            )}
          </div>
        </div>

        {/* Mood */}
        <div style={{ border: "1px solid #ddd", borderRadius: 16, padding: 12 }}>
          <div style={{ opacity: 0.75, fontSize: 12 }}>🎭 Päivän tunnelma</div>
          <div style={{ fontSize: 18, fontWeight: 700, marginTop: 8, lineHeight: 1.35 }}>
            {mood ? `“${mood.text}”` : "Haetaan…"}
          </div>
          <div style={{ marginTop: 10, opacity: 0.8, fontSize: 13, lineHeight: 1.35 }}>
            {weather ? (
              <>
                Nyt {fmtTemp(todayTemp)} · tänään sade {fmtMm(todayRain)} · tuuli {fmtMs(nowWind)}
              </>
            ) : (
              " "
            )}
          </div>
        </div>
      </div>

      {/* Map + Weather */}
      <div
        style={{
          marginTop: 12,
          display: "grid",
          gridTemplateColumns: isMobile ? "1fr" : "2fr 1fr",
          gap: 12
        }}
      >
        {/* Map */}
        <div
          style={{
            height: isMobile ? 360 : 420,
            borderRadius: 16,
            overflow: "hidden",
            border: "1px solid #ddd"
          }}
        >
          <MapContainer center={pos} zoom={10} style={{ height: "100%", width: "100%" }}>
            <FlyTo pos={pos} zoom={10} />
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <Marker position={pos}>
              <Popup>{label}</Popup>
            </Marker>
          </MapContainer>
        </div>

        {/* Weather */}
        <div style={{ border: "1px solid #ddd", borderRadius: 16, padding: 12 }}>
          <h2 style={{ marginTop: 0, marginBottom: 6 }}>Nyt</h2>
          <div style={{ fontSize: 28, fontWeight: 700 }}>{fmtTemp(todayTemp)}</div>
          <div style={{ opacity: 0.75, marginBottom: 12, lineHeight: 1.3 }}>{label}</div>

          <div style={{ display: "grid", gap: 6, marginBottom: 12 }}>
            <div>Tuuli: {fmtMs(nowWind)}</div>
            <div>Tänään sade: {fmtMm(todayRain)}</div>
          </div>

          <h3 style={{ marginTop: 0 }}>5 päivää</h3>
          <div style={{ display: "grid", gap: 8 }}>
            {next5.map((d) => (
              <div key={d.date} style={{ border: "1px solid #eee", borderRadius: 12, padding: 10 }}>
                <div style={{ fontWeight: 700 }}>{d.date}</div>
                <div>
                  {fmtTemp(d.tmin)} – {fmtTemp(d.tmax)} · sade {fmtMm(d.rain)}
                </div>
              </div>
            ))}
            {next5.length === 0 && <div style={{ opacity: 0.7 }}>Haetaan…</div>}
          </div>
        </div>
      </div>

      {/* Footer + Opt-in Pamela */}
      <div style={{ marginTop: 16, paddingTop: 12, borderTop: "1px solid #eee" }}>
        <p style={{ margin: 0, opacity: 0.7, lineHeight: 1.35 }}>
          Data: Open-Meteo · Kartta: OpenStreetMap
        </p>

        <div style={{ marginTop: 10 }}>
          <button
            onClick={onAskPamela}
            style={{
              padding: "10px 12px",
              borderRadius: 12,
              cursor: "pointer"
            }}
          >
            Haluatko nähdä kuvan Pamelasta?
          </button>

          {pamelaImage && (
            <div
              style={{
                marginTop: 10,
                border: "1px solid #ddd",
                borderRadius: 16,
                overflow: "hidden"
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: 10 }}>
                <div style={{ fontWeight: 700 }}>Satunnainen kuva</div>
                <button
                  onClick={() => setPamelaImage(null)}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 10,
                    cursor: "pointer"
                  }}
                >
                  Sulje
                </button>
              </div>

              <img
                src={pamelaImage.url}
                alt="Pamela"
                style={{
                  width: "100%",
                  maxHeight: isMobile ? 220 : 280,
                  objectFit: "cover",
                  display: "block"
                }}
              />

              <div style={{ fontSize: 12, opacity: 0.7, padding: 10, lineHeight: 1.35 }}>
                Kuva: {pamelaImage.author} · {pamelaImage.license}
                {pamelaImage.source !== "Internal licensed asset" && (
                  <>
                    {" "}
                    ·{" "}
                    <a href={pamelaImage.source} target="_blank" rel="noreferrer">
                      lähde
                    </a>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
