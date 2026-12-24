// hooks/useRasData.ts
import { useState, useEffect } from 'react';
import Papa from 'papaparse';
import { Path_URL } from '@/lib/utility';

// ─── Types ────────────────────────────────────────────────────

export interface WaterLevelPoint {
  river:        string;
  time:         string;   // "YYYY-MM-DDTHH:mm:ss" (ตามเวลาในไฟล์ CSV ไม่แปลง timezone)
  station:      string;
  elevation:    number;
  crossSection: number;
}

export interface ForecastSnapshot {
  date:   string;             // "YYYY-MM-DD" = วันที่รัน forecast นั้น (เวลาไทย)
  points: WaterLevelPoint[];
}

export interface RasData {
  today:    ForecastSnapshot | null;
  archive:  ForecastSnapshot[];        // เรียงจากเก่า → ใหม่
  loading:  boolean;
  archiveLoading: boolean;
  profile: WaterLevelPoint[] | null;
  profileError: boolean;
  error:    string | null;
}

// ─── Station mapping ──────────────────────────────────────────
export const STATION_MAPPING: Record<string, number> = {
  "YR.01": 72518,
  "YR.02": 4423,
  "YR.03": 22019,
  "YR.04": 6019,
  "YR.05": 54578,
  "YR.06": 6812,
  "Y.15": 93590,
  "Y.50": 54108,
};

const CROSS_TO_STATION = new Map<number, string>(
  Object.entries(STATION_MAPPING).map(([k, v]) => [v, k])
);

// ─── Time helpers ─────────────────────────────────────────────

/** "YYYY-MM-DDTHH:mm:ss" → timestamp ที่ถือเวลาตามไฟล์ CSV (ไม่แปลง timezone)
 *  ใช้ร่วมกับ ApexCharts ที่แสดงแกนเวลาแบบ UTC จะได้ตรงกับ CSV */
export function toTs(iso: string): number {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return NaN;
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
}

/** วันนี้ตามเวลาไทย "YYYY-MM-DD" */
export function thaiTodayYMD(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date());
}

/** จุดเริ่ม forecast = 08:00 ของวันนี้ (เวลาไทย) */
export function forecastStartTs(date = thaiTodayYMD()): number {
  return toTs(`${date}T08:00:00`);
}

/** สร้าง array ของวันที่ย้อนหลัง n วัน (เวลาไทย) รูปแบบ "YYYY-MM-DD" เรียง เก่า → ใหม่ */
function pastDates(date: string, n: number): string[] {
  const base = new Date(`${date}T00:00:00Z`);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(base);
    d.setUTCDate(d.getUTCDate() - (i + 1));
    return d.toISOString().slice(0, 10);
  }).reverse();
}

// ─── CSV helpers ──────────────────────────────────────────────

/** แปลง "dd/mm/yyyy HH:mm" (พ.ศ. หรือ ค.ศ.) → "YYYY-MM-DDTHH:mm:00" */
function parseDateString(raw: string | undefined): string | null {
  if (!raw) return null;
  const [datePart, timePart] = raw.trim().split(/\s+/);
  if (!datePart || !timePart) return null;

  const [d, m, y] = datePart.split('/').map(Number);
  const [h, min]  = timePart.split(':').map(Number);
  if ([d, m, y, h, min].some(isNaN)) return null;

  const fullYear = y > 2500 ? y - 543 : y;
  return `${fullYear}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}T${String(h).padStart(2,'0')}:${String(min).padStart(2,'0')}:00`;
}

/** parse CSV text → WaterLevelPoint[] */
function parseCsv(csvText: string, scope: "stations" | "full"): WaterLevelPoint[] {
  const result = Papa.parse<Record<string, string>>(csvText, {
    header:          true,
    skipEmptyLines:  true,
    transformHeader: h => h.trim(),
    dynamicTyping:   false,
  });

  return result.data
    .map(row => {
      const crossSection = Number(row['Cross Section']?.trim());
      const elevation    = parseFloat(row['Water_Elevation']?.trim());
      const river        = (row['River'] ?? '').trim();

      if (!Number.isFinite(crossSection) || !Number.isFinite(elevation)) return null;
      const station = CROSS_TO_STATION.get(crossSection) ?? '';
      if (scope === 'stations' && !station) return null;

      const time = parseDateString(row['Date']);
      if (!time) return null;
      return { time, station, elevation, crossSection, river };
    })
    .filter((p): p is WaterLevelPoint => p !== null);
}

async function fetchCsv(url: string, signal: AbortSignal, scope: 'stations' | 'full') {
  try {
    const response = await fetch(url, { cache: 'no-store', signal });
    if (!response.ok) return null;
    const points = parseCsv(await response.text(), scope);
    return points.length ? { points, lastModified: response.headers.get('Last-Modified') } : null;
  } catch {
    return null;
  }
}

function currentRunDate(points: WaterLevelPoint[], lastModified: string | null) {
  let first = points[0].time;
  let last = first;
  for (const { time } of points) {
    if (time < first) first = time;
    if (time > last) last = time;
  }

  // hec_ras_run.py runs from 07:00 seven days before the issue date to 06:00 six days after.
  if (first.endsWith('T07:00:00') && last.endsWith('T06:00:00')) {
    const dayMs = 24 * 60 * 60 * 1000;
    const fromStart = new Date(toTs(first) + 7 * dayMs).toISOString().slice(0, 10);
    const fromEnd = new Date(toTs(last) - 6 * dayMs).toISOString().slice(0, 10);
    if (fromStart === fromEnd) return fromStart;
  }

  const modified = lastModified ? new Date(lastModified) : null;
  return modified && Number.isFinite(modified.getTime())
    ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(modified)
    : thaiTodayYMD();
}

const rasPath = `${Path_URL}/ras-output`;
const currentCsv = `${rasPath}/output_ras.csv`;
const archiveCsv = (date: string) => `${rasPath}/archive/output_ras_${date}.csv`;

export function useRasData(archiveDays = 3): RasData {
  const [today, setToday] = useState<ForecastSnapshot | null>(null);
  const [archive, setArchive] = useState<ForecastSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [archiveLoading, setArchiveLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<WaterLevelPoint[] | null>(null);
  const [profileError, setProfileError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    setLoading(true);
    setArchiveLoading(true);
    setError(null);
    setToday(null);
    setArchive([]);
    setProfile(null);
    setProfileError(false);

    async function load() {
      const current = await fetchCsv(currentCsv, signal, 'full');
      if (signal.aborted) return;

      const date = current ? currentRunDate(current.points, current.lastModified) : thaiTodayYMD();
      const stations = current?.points.filter(point => point.station) ?? [];
      const profile = current?.points.filter(point => point.river === 'YOM') ?? [];
      setToday(stations.length ? { date, points: stations } : null);
      setError(stations.length ? null : 'ไม่พบข้อมูลพยากรณ์ของสถานีในไฟล์ RAS รอบล่าสุด');
      setProfile(profile);
      setProfileError(!current);
      setLoading(false);

      const snapshots = await Promise.all(pastDates(date, archiveDays).map(async date => {
        const result = await fetchCsv(archiveCsv(date), signal, 'stations');
        return result ? { date, points: result.points } : null;
      }));
      if (signal.aborted) return;
      setArchive(snapshots.filter((snapshot): snapshot is ForecastSnapshot => snapshot !== null));
      setArchiveLoading(false);
    }

    void load();
    return () => controller.abort();
  }, [archiveDays]);

  return { today, archive, loading, archiveLoading, error, profile, profileError };
}
