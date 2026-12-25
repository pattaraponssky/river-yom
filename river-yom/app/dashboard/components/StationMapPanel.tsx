'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Box, Button, Chip, IconButton, Skeleton, Stack, ToggleButton, Typography, useTheme } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import type { ApexOptions } from 'apexcharts';
import type { StationInfo } from '@/components/HydroMap/hydro';
import { buildWaterLevelAnnotations, buildWaterLevelYAxis, fetchHistory } from '@/components/HydroMap/utils/chartUtils';
import { formatReadingTime, readingNumber } from '@/components/HydroMap/utils/readingUtils';
import { compareToBank, getBankLevel, TELE_WARN_LEVELS } from '@/lib/warnLevels';
import { overviewMenu, overviewPill } from '../../waterOverview';
import { mapTone, stationLayers, type StationLayer, type StationReading } from './mapStations';

const Chart = dynamic(() => import('react-apexcharts'), {
  ssr: false, loading: () => <Skeleton variant="rounded" height={210} aria-label="กำลังโหลดกราฟ" />,
});

const metrics = {
  wl: { label: 'ระดับน้ำ', unit: 'ม.รทก.', tone: 'red', decimals: 2 },
  discharge: { label: 'อัตราการไหล', unit: 'ลบ.ม./วินาที', tone: 'blue', decimals: 2 },
  rain_mm: { label: 'ปริมาณน้ำฝน', unit: 'มม.', tone: 'green', decimals: 2 },
  rainSeries: { label: 'ฝนสะสม', unit: 'มม.', tone: 'red', decimals: 2 },
  wl_upper: { label: 'ระดับน้ำเหนือ', unit: 'ม.รทก.', tone: 'red', decimals: 2 },
  wl_lower: { label: 'ระดับน้ำท้าย', unit: 'ม.รทก.', tone: 'red', decimals: 2 },
} as const;

type Metric = keyof typeof metrics;
const layerMetrics: Record<StationLayer, Metric[]> = {
  flow: ['discharge', 'wl'],
  rain: ['rain_mm', 'rainSeries'],
  gate: ['discharge', 'wl_upper', 'wl_lower'],
  tele: ['wl', 'discharge', 'rain_mm'],
};

const dateLabel = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' });
type History = { status: 'loading' | 'ready' | 'error'; rows: StationReading[] };

function readingTimestamp(value: string) {
  const iso = value.trim().replace(' ', 'T');
  if (!iso.includes('T')) return Date.parse(`${iso}T00:00:00+07:00`);
  return Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : `${iso}+07:00`);
}

export default function StationMapPanel({ station, layer, latest, onClose }: {
  station: Pick<StationInfo, 'sta_code' | 'sta_name' | 'district' | 'province'>;
  layer: StationLayer;
  latest?: StationReading;
  onClose: () => void;
}) {
  const { palette } = useTheme();
  const [history, setHistory] = useState<History>({ status: 'loading', rows: [] });
  const [field, setField] = useState<Metric>();
  const code = String(station.sta_code);

  useEffect(() => {
    let active = true;
    fetchHistory(layer).then(rows => {
      if (!active) return;
      setHistory({
        status: 'ready',
        rows: rows.filter(row => String(row.sta_code) === code
          && typeof row.datetime === 'string'),
      });
    }).catch(() => {
      if (active) setHistory({ status: 'error', rows: [] });
    });
    return () => { active = false; };
  }, [layer, code]);

  const points = history.rows.map(row => ({ row, time: readingTimestamp(row.datetime) }))
    .filter(({ time }) => Number.isFinite(time))
    .sort((a, b) => a.time - b.time);
  const last = points.at(-1);
  const latestTime = latest?.datetime ? readingTimestamp(latest.datetime) : NaN;
  const current = last && (!Number.isFinite(latestTime) || last.time > latestTime) ? last.row : latest;
  const measurementFields = layerMetrics[layer];
  const chartFields = measurementFields.filter(key => points.some(({ row }) =>
    readingNumber(row[key === 'rainSeries' ? 'rain_mm' : key]) !== null));
  const activeField = field && chartFields.includes(field) ? field : chartFields[0];
  const metric = activeField ? metrics[activeField] : undefined;
  const layerColor = mapTone('blue', palette.mode);
  const toneFor = (key: Metric) => mapTone(key === 'rain_mm' && layer === 'rain' ? 'blue' : metrics[key].tone, palette.mode);
  const chartColor = activeField ? toneFor(activeField) : undefined;
  const location = [station.district && `อ.${station.district}`, station.province && `จ.${station.province}`].filter(Boolean).join(' ');
  const bank = layer === 'tele' ? getBankLevel(TELE_WARN_LEVELS, code) : null;
  const currentLevel = readingNumber(current?.wl);
  const bankComparison = layer === 'tele' && currentLevel !== null ? compareToBank(TELE_WARN_LEVELS, code, currentLevel) : null;
  let cumulative = 0;
  const series = activeField ? points.map(({ row, time }) => {
    const value = readingNumber(row[activeField === 'rainSeries' ? 'rain_mm' : activeField]);
    if (activeField !== 'rainSeries') return { x: time, y: value };
    cumulative += value ?? 0;
    return { x: time, y: Number(cumulative.toFixed(2)) };
  }) : [];

  const chartKey = layer === 'tele' && activeField === 'wl' ? 'tele_wl' : activeField ?? '';
  const options: ApexOptions = {
    chart: { toolbar: { show: false }, zoom: { enabled: false }, foreColor: palette.text.secondary },
    colors: chartColor ? [chartColor.line] : [],
    dataLabels: { enabled: false },
    stroke: { width: 3 },
    markers: { size: activeField === 'rain_mm' ? 0 : 3 },
    grid: { borderColor: palette.divider },
    xaxis: { type: 'datetime', labels: { datetimeUTC: true, formatter: (label, timestamp) =>
      Number.isFinite(timestamp) ? dateLabel.format(timestamp) : String(label) } },
    yaxis: { ...buildWaterLevelYAxis(chartKey, code, series), labels: { formatter: value => value.toFixed(2) } },
    annotations: buildWaterLevelAnnotations(chartKey, code),
    tooltip: {
      theme: palette.mode,
      x: { formatter: value => Number.isFinite(Number(value)) ? formatReadingTime(new Date(Number(value)).toISOString()) : String(value) },
      y: { formatter: value => `${value.toFixed(metric?.decimals ?? 2)} ${metric?.unit ?? ''}` },
    },
  };

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={1}>
        <Box sx={{ minWidth: 0 }}>
          <Chip size="small" label={stationLayers[layer].label} variant="outlined"
            sx={{ mb: 0.75, bgcolor: layerColor.tint, color: layerColor.accent, borderColor: layerColor.border, fontWeight: 600 }} />
          <Typography component="h3" sx={{ fontWeight: 700, fontSize: '1.15rem', overflowWrap: 'anywhere' }}>
            {station.sta_name?.trim() || code}
          </Typography>
          <Typography variant="body2" color="text.secondary">{[code, location].filter(Boolean).join(' · ')}</Typography>
        </Box>
        <IconButton aria-label="ปิดข้อมูลสถานี" size="small" onClick={onClose}><CloseIcon fontSize="small" /></IconButton>
      </Stack>
      <Box>
        <Typography component="h4" fontWeight={700}>ค่าตรวจวัดล่าสุด</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          {current ? formatReadingTime(current.datetime.length === 10 ? `${current.datetime}T00:00:00` : current.datetime)
            : history.status === 'loading' ? 'กำลังโหลดข้อมูลสถานี…' : 'ไม่มีข้อมูลล่าสุด'}
        </Typography>
        <Stack component="dl" spacing={0.75} sx={{ m: 0 }}>
          {measurementFields.filter(key => key !== 'rainSeries').map(key => {
            const { label, unit, decimals } = metrics[key];
            const colors = toneFor(key);
            const value = readingNumber(current?.[key]);
            return (
              <Stack key={key} direction="row" justifyContent="space-between" alignItems="baseline" useFlexGap flexWrap="wrap"
                gap={0.5} sx={{ px: 1.25, py: 0.85, borderRadius: 2, bgcolor: colors.tint, borderInlineStart: `3px solid ${colors.border}` }}>
                <Typography component="dt" variant="body2" sx={{ color: colors.accent, fontWeight: 600 }}>{label}</Typography>
                <Typography component="dd" variant="body2" sx={{ m: 0, color: colors.accent, fontWeight: 700 }}>
                  {value === null ? '—' : `${value.toLocaleString('th-TH', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })} ${unit}`}
                </Typography>
              </Stack>
            );
          })}
        </Stack>
        {bank != null && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
            ระดับตลิ่ง <Box component="span" sx={{ color: 'text.secondary', fontWeight: 600 }}>{bank.toFixed(2)}</Box> ม.รทก.
            {bankComparison && <> · เทียบระดับตลิ่ง <Box component="span" sx={{ color: 'secondary.main', fontWeight: 600 }}>{bankComparison.label}</Box> ม.</>}
          </Typography>
        )}
      </Box>

      <Box sx={{ minWidth: 0 }}>
        <Typography component="h4" fontWeight={700} sx={{ mb: 0.75 }}>กราฟย้อนหลัง 14 วัน</Typography>
        {history.status === 'loading' && <Skeleton variant="rounded" height={210} aria-label="กำลังโหลดข้อมูลย้อนหลัง" />}
        {history.status === 'error' && <Typography variant="body2" color="error.main">โหลดข้อมูลย้อนหลังไม่สำเร็จ</Typography>}
        {history.status === 'ready' && !metric && <Typography variant="body2" color="text.secondary">ไม่มีข้อมูลย้อนหลังในช่วงนี้</Typography>}
        {activeField && metric && (
          <>
            <Box role="group" aria-label="ตัวเลือกกราฟย้อนหลัง" sx={{ ...overviewMenu, mb: 0.75 }}>
              {chartFields.map(key => {
                const colors = toneFor(key);
                return <ToggleButton key={key} value={key} selected={key === activeField} onChange={() => setField(key)}
                  size="small" sx={{ ...overviewPill, fontSize: '0.75rem', color: colors.accent, bgcolor: colors.tint,
                    '&.Mui-selected, &.Mui-selected:hover': { color: colors.accent, bgcolor: colors.tint, borderColor: colors.accent } }}>
                  {metrics[key].label}
                </ToggleButton>;
              })}
            </Box>
            <Typography variant="caption" color="text.secondary">{metric.unit}</Typography>
            <Chart key={activeField} type={activeField === 'rain_mm' ? 'bar' : 'line'}
              series={[{ name: metric.label, data: series }]} options={options} width="100%" height={210} />
          </>
        )}
      </Box>
      <Button component={Link} href={`/${layer}/?tab=0&station=${encodeURIComponent(code)}`}
        variant="outlined" sx={{ ...overviewPill, alignSelf: 'flex-start' }}>ดูข้อมูลย้อนหลัง</Button>
    </Stack>
  );
}
