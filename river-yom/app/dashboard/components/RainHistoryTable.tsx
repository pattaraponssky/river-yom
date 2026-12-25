import { useEffect, useMemo, useState } from 'react';
import { alpha, Box, Paper, Skeleton, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import WaterDropIcon from '@mui/icons-material/WaterDrop';
import WbSunnyOutlinedIcon from '@mui/icons-material/WbSunnyOutlined';
import { API_URL } from '@/lib/utility';
import { thaiTodayYMD } from '@/components/hooks/useRasData';
import type { RainDataItem, StationInfo } from '@/components/HydroMap/hydro';
import { fetchHistory } from '@/components/HydroMap/utils/chartUtils';
import { readingNumber } from '@/components/HydroMap/utils/readingUtils';

type DailyReading = { amount: number; time: string };
type RainSource = 'rain' | 'tele';
type RainReading = Pick<RainDataItem, 'sta_code' | 'datetime' | 'rain_mm'>;
type History = {
  status: 'loading' | 'ready' | 'error';
  rows: Record<RainSource, RainReading[]>;
  missingSource?: RainSource;
};

const sourceLabels = { rain: 'สถานีวัดฝน', tele: 'สถานีโครงการ' };
const emptyRows = { rain: [], tele: [] };

const fullDate = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const weekdays = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const millimetres = new Intl.NumberFormat('th-TH', { maximumFractionDigits: 2 });

function buildRainWeek(rows: History['rows'], stationInfo: Record<RainSource, StationInfo[]>, today: string) {
  const byStation = new Map<string, {
    code: string; name: string; source: RainSource; dates: Map<string, DailyReading>;
  }>();
  let endDay = '';
  for (const source of ['rain', 'tele'] as const) {
    for (const station of stationInfo[source]) {
      const code = String(station.sta_code);
      byStation.set(`${source}:${code}`, {
        code, source, name: station.name?.trim() || station.sta_name?.trim() || code,
        dates: new Map<string, DailyReading>(),
      });
    }
    for (const { sta_code, datetime, rain_mm } of rows[source]) {
      const timestamp = datetime?.replace('T', ' ') ?? '';
      const day = timestamp.slice(0, 10);
      const time = timestamp.slice(11, 19);
      const amount = readingNumber(rain_mm);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > today || amount === null || amount < 0) continue;

      const code = String(sta_code);
      const id = `${source}:${code}`;
      const station = byStation.get(id) ?? { code, source, name: code, dates: new Map<string, DailyReading>() };
      const current = station.dates.get(day);
      // Prefer the daily 07:00 reading over any other reading on the same day.
      if (!current || (current.time !== '07:00:00' && (time === '07:00:00' || time > current.time))) {
        station.dates.set(day, { amount, time });
      }
      byStation.set(id, station);
      if (day > endDay) endDay = day;
    }
  }

  if (!endDay) return null;
  const end = new Date(`${endDay}T00:00:00Z`).getTime();
  if (!Number.isFinite(end)) return null;
  const days = Array.from({ length: 7 }, (_, index) => new Date(end - (6 - index) * 86400000));
  const keys = days.map(day => day.toISOString().slice(0, 10));
  const stations = [...byStation.entries()].map(([id, { code, name, source, dates }]) => {
    const amounts = keys.map(key => dates.get(key)?.amount ?? null);
    const count = amounts.filter(amount => amount !== null).length;
    const total = amounts.reduce<number>((sum, amount) => sum + (amount ?? 0), 0);
    return { id, code, name, source, amounts, count, total };
  }).sort((a, b) => Number(b.count > 0) - Number(a.count > 0) || b.total - a.total || b.count - a.count
    || a.code.localeCompare(b.code, 'en', { numeric: true }));

  return { days, stations };
}

export default function RainHistoryTable({ rainStations, teleStations }: {
  rainStations: StationInfo[];
  teleStations: StationInfo[];
}) {
  const [history, setHistory] = useState<History>({ status: 'loading', rows: emptyRows });

  useEffect(() => {
    const controller = new AbortController();
    const rain = fetch(`${API_URL}/api/rain_data_last_7_days`, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error(`Failed to load rainfall history: ${response.status}`);
        const result = await response.json();
        if (Array.isArray(result.data)) return result.data as RainReading[];
        if (result.message === 'ไม่พบข้อมูลสถานีในช่วง 7 วันล่าสุด') return [];
        throw new Error('Invalid rainfall history response');
      });

    // Share the 07:00 Tele readings with the charts opened from the map.
    void Promise.allSettled([rain, fetchHistory('tele')]).then(([rainResult, teleResult]) => {
      if (controller.signal.aborted) return;
      if (rainResult.status === 'rejected' && teleResult.status === 'rejected') {
        setHistory({ status: 'error', rows: emptyRows });
        return;
      }
      setHistory({
        status: 'ready',
        rows: {
          rain: rainResult.status === 'fulfilled' ? rainResult.value : [],
          tele: teleResult.status === 'fulfilled' ? teleResult.value : [],
        },
        missingSource: rainResult.status === 'rejected' ? 'rain'
          : teleResult.status === 'rejected' ? 'tele' : undefined,
      });
    });
    return () => controller.abort();
  }, []);

  const week = useMemo(() => buildRainWeek(history.rows, {
    rain: rainStations, tele: teleStations,
  }, thaiTodayYMD()), [history.rows, rainStations, teleStations]);

  return (
    <Paper component="section" variant="outlined" id="map-rain-history" aria-labelledby="rain-week-title"
      aria-busy={history.status === 'loading'} sx={{ p: 1, minWidth: 0, borderRadius: 2 }}>
      <Typography component="h3" id="rain-week-title" fontWeight={700} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        <WaterDropIcon aria-hidden sx={{ fontSize: 18, color: 'info.main' }} />
        ฝนย้อนหลัง 7 วัน
      </Typography>
      {week && (
        <Typography display="block" variant="caption" color="text.secondary" sx={{ mt: 0.25, mb: 0.75 }}>
          {fullDate.format(week.days[0])} – {fullDate.format(week.days[6])}
        </Typography>
      )}
      {!week && (history.status === 'loading' ? (
        <Skeleton variant="rounded" height={100} sx={{ mt: 1 }} aria-label="กำลังโหลดฝนย้อนหลัง" />
      ) : (
        <Typography role="status" variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
          {history.status === 'error' ? 'โหลดข้อมูลฝนย้อนหลังไม่สำเร็จ' : 'ยังไม่มีข้อมูลฝนย้อนหลัง'}
        </Typography>
      ))}
      {history.missingSource && (
        <Typography display="block" role="status" variant="caption" color="text.secondary" sx={{ my: 0.5 }}>
          โหลดข้อมูลย้อนหลังของ{sourceLabels[history.missingSource]}ไม่สำเร็จ
        </Typography>
      )}
      {week && (
        <>
          <Table size="small" aria-label="ฝนรายวันแยกตามสถานี" sx={{
            tableLayout: 'fixed', width: '100%',
            '& .MuiTableCell-root': { py: 0.6, px: 0.125, lineHeight: 1.25, fontSize: '0.69rem' },
          }}>
            <TableHead sx={{ bgcolor: 'action.hover' }}>
              <TableRow>
                <TableCell scope="col" sx={{ width: '31%', fontWeight: 700 }}>สถานี</TableCell>
                {week.days.map(day => (
                  <TableCell key={day.toISOString()} scope="col" align="center"
                    title={fullDate.format(day)} aria-label={fullDate.format(day)}>
                    <Box component="time" dateTime={day.toISOString().slice(0, 10)}>
                      {weekdays[day.getUTCDay()]}<br />
                      <Box component="strong">{day.getUTCDate()}</Box>
                    </Box>
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {week.stations.map(({ id, name, source, amounts, count, total }) => (
                <TableRow key={id}>
                  <TableCell component="th" scope="row">
                    <Box sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{name}</Box>
                    <Box sx={{ color: 'text.secondary', mt: 0.25, overflowWrap: 'anywhere' }}>
                      {source === 'tele' && <Box>{sourceLabels.tele}</Box>}
                      {count ? <>รวม <Box component="span" sx={{ color: 'success.main', fontWeight: 700 }}>{millimetres.format(total)}</Box> มม.</> : 'ไม่มีข้อมูล'}
                    </Box>
                  </TableCell>
                  {amounts.map((amount, index) => {
                    const rainy = amount !== null && amount > 0;
                    const WeatherIcon = rainy ? WaterDropIcon : WbSunnyOutlinedIcon;
                    return (
                      <TableCell key={index} align="center" sx={theme => ({
                        bgcolor: rainy ? alpha(theme.palette.info.main, 0.12) : undefined,
                        overflowWrap: 'anywhere', fontVariantNumeric: 'tabular-nums',
                      })}>
                        {amount !== null && (
                          <WeatherIcon titleAccess={rainy ? 'มีฝน' : 'ไม่มีฝน'} sx={{
                            display: 'block', fontSize: 16, mx: 'auto', mb: 0.25,
                            color: rainy ? 'info.main' : 'warning.main',
                          }} />
                        )}
                        {amount === null ? '—' : millimetres.format(amount)}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Typography display="block" variant="caption" color="error" sx={{ mt: 0.75 }}>
            หน่วย มม. ต่อวัน · — คือไม่มีข้อมูล · เรียงตามยอดฝนรวมจากมากไปน้อย
          </Typography>
        </>
      )}
    </Paper>
  );
}
