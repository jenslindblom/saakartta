import { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";

/* =========================
   Banner images (licensed)
   ========================= */

type LicensedImage = {
  url: string;
  author: string;
  source: string;
  license: string;
};

const LICENSED_BANNERS: LicensedImage[] = [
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
  current?: { temperature_2m?: number };
  daily?: {
    time?: string[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_sum?: number[];
  };
};

async function fetchWeather(lat: number, lon: number): Promise<Weather> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto`;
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
   App
   ========================= */

export default function App() {
  const isMobile = useIsMobile(860);
  const [banner] = useState(() => pickRandom(LICENSED_BANNERS));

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

  return (
    <div
      style={{
        padding: isMobile ? 12 : 16,
        fontFamily: "system-ui",
        maxWidth: 1200,
        margin: "0 auto"
      }}
    >
      {/* Banner */}
      <div style={{ marginBottom: 12 }}>
        <img
          src={banner.url}
          alt="Banner"
          style={{
            width: "100%",
            maxHeight: isMobile ? 160 : 220,
            objectFit: "cover",
            borderRadius: 16
          }}
        />
        <div style={{ fontSize: 12, opacity: 0.7, marginTop: 6, lineHeight: 1.35 }}>
          Kuva: {banner.author} · {banner.license}
          {banner.source !== "Internal licensed asset" && (
            <>
              {" "}
              ·{" "}
              <a href={banner.source} target="_blank" rel="noreferrer">
                lähde
              </a>
            </>
          )}
        </div>
      </div>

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

      {/* Main layout: 2 columns on desktop, 1 column on mobile */}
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

      <p style={{ marginTop: 12, opacity: 0.7, lineHeight: 1.35 }}>
        Data: Open-Meteo · Kartta: OpenStreetMap
      </p>
    </div>
  );
}
