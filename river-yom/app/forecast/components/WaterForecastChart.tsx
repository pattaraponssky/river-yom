// components/WaterForecastChart.tsx
'use client';

import React, { useState, useMemo } from 'react';
import {
  Paper, Box, Typography, Grid, MenuItem, Select, Stack,
  ToggleButton, useTheme,
} from '@mui/material';
import { ApexOptions } from 'apexcharts';
import dynamic from 'next/dynamic';
import { ForecastPlotSkeleton, ForecastSkeleton } from './ForecastSkeleton';
import { overviewMenu, overviewPill, waterTone } from '../../waterOverview';
import { ForecastSnapshot, WaterLevelPoint, toTs, forecastStartTs } from '@/components/hooks/useRasData';
import { TELE_WARN_LEVELS, getWarnLevel } from '@/lib/warnLevels';

const ReactApexChart = dynamic(() => import('react-apexcharts'), { ssr: false, loading: () => <ForecastPlotSkeleton /> });

// ─── Types ────────────────────────────────────────────────────

interface Props {
  today:   ForecastSnapshot | null;
  archive: ForecastSnapshot[];          // เรียง เก่า → ใหม่
}

type ViewMode = 'all' | 'single';
type ChartPeriod = 'full' | 'history' | 'forecast';
interface StationMetaData {
  staCode:  string;
  location: string;
  tambon:   string;
  maxY:     number;
}

const STATION_META: StationMetaData[] = [
  { staCode: 'YR.01', location: 'สะพานชุมแสงสงคราม',    tambon: 'ต.ชุมแสงสงคราม อ.บางระกำ จ.พิษณุโลก', maxY: 41 },
  { staCode: 'YR.02', location: 'สะพานบ้านห้วงกระได',    tambon: 'ต.บางระกำ อ.บางระกำ จ.พิษณุโลก',      maxY: 42 },
  { staCode: 'YR.03', location: 'สะพานวัดทุ่งอ้ายโห้',    tambon: 'ต.ชุมแสงสงคราม อ.บางระกำ จ.พิษณุโลก', maxY: 45 },
  { staCode: 'YR.04', location: 'สะพานข้ามคลองกรุงกรัก', tambon: 'ต.บางระกำ อ.บางระกำ จ.พิษณุโลก',      maxY: 43 },
  { staCode: 'YR.05', location: 'สะพานท่านางงาม',        tambon: 'ต.ท่านางงาม อ.บางระกำ จ.พิษณุโลก',    maxY: 41 },
  { staCode: 'YR.06', location: 'สะพานข้ามคลองคด',       tambon: 'ต.บ่อทอง อ.บางระกำ จ.พิษณุโลก',       maxY: 40 },
];
interface ThresholdData {
  staCode:  string;
  location: string;
  tambon:   string;
  watch:    number;
  alert:    number;
  crisis:   number;
  maxY:     number;
}

function buildThresholdMap(): Map<string, ThresholdData> {
  const map = new Map<string, ThresholdData>();

  STATION_META.forEach(meta => {
    const level = getWarnLevel(TELE_WARN_LEVELS, meta.staCode);

    if (!level) {
      console.warn(
        `[WaterForecastChart] ไม่พบเกณฑ์เตือนภัยของสถานี "${meta.staCode}" ใน warnLevels.ts (TELE_WARN_LEVELS) — จะไม่แสดงเส้น threshold ของสถานีนี้`
      );
      return;
    }

    map.set(meta.staCode, {
      staCode: meta.staCode,
      location: meta.location,
      tambon: meta.tambon,
      watch: level.watch,
      alert: level.alert,
      crisis: level.crisis,
      maxY: meta.maxY,
    });
  });

  return map;
}

const THRESHOLD_MAP = buildThresholdMap();

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const MODEL_HISTORY_LABEL = 'ค่าระดับน้ำย้อนหลังจากแบบจำลอง';
const CURRENT_FORECAST_LABEL = 'พยากรณ์รอบล่าสุด';
const SERIES_COLORS = ['#1E88E5', '#66BB6A', '#90A4AE'];
const modelDateTime = new Intl.DateTimeFormat('th-TH', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC', hourCycle: 'h23',
});
const stations = STATION_META.map(meta => meta.staCode);

function stationPoints(points: WaterLevelPoint[], station: string, start: number, end: number) {
  return points
    .filter(point => point.station === station)
    .map(point => ({ x: toTs(point.time), y: point.elevation }))
    .filter(point => point.x >= start && point.x < end)
    .sort((a, b) => a.x - b.x);
}

// ─── Chart options builder ────────────────────────────────────

function buildOptions(
  stationCode: string,
  allSeriesData: { x: number; y: number }[],
  isDark: boolean,
  tofTs: number,
  range: { min: number; max?: number },
): ApexOptions {
  const thr      = THRESHOLD_MAP.get(stationCode);
  const vals     = allSeriesData.map(d => d.y);
  const maxData  = vals.length ? Math.max(...vals) : 0;
  const minData  = vals.length ? Math.min(...vals) : 0;

  const yAnnotations: ApexAnnotations['yaxis'] = thr ? [
    {
      y: thr.crisis,
      borderColor: '#D32F2F', borderWidth: 2, strokeDashArray: 5,
      label: { borderColor: '#D32F2F', style: { color: '#fff', background: '#D32F2F', fontSize: '12px', fontWeight: 600 }, text: `ระดับตลิ่ง (${thr.crisis.toFixed(2)} ม.รทก.)` },
    },
    {
      y: thr.alert,
      borderColor: 'orange', borderWidth: 2,
      label: { borderColor: 'orange', style: { color: '#fff', background: 'orange', fontSize: '12px', fontWeight: 600 }, text: '' },
    },
    {
      y: thr.watch,
      borderColor: '#FFD700', borderWidth: 2,
      label: { borderColor: '#FFD700', style: { color: '#fff', background: '#FFD700', fontSize: '12px', fontWeight: 600 }, text: '' },
    },
  ] : [];

  const baseMax  = Math.max(maxData, thr?.crisis ?? 0, thr?.maxY ?? 0);

  return {
    chart: {
      background: 'transparent',
      fontFamily: 'Prompt',
      foreColor:  isDark ? '#e2e8f0' : '#334155',
      type:    'line',
      height:  420,
      zoom:    { enabled: false, allowMouseWheelZoom: false },
      toolbar: { show: true },
    },
    theme: { mode: isDark ? 'dark' : 'light' },
    grid: { borderColor: waterTone('slate', isDark ? 'dark' : 'light').border },
    xaxis: {
      type: 'datetime',
      ...range,
      labels: { format: 'dd MMM', datetimeUTC: true, hideOverlappingLabels: true },
    },
    yaxis: {
      min: Math.max(0, minData - 0.2),
      max: baseMax + 0.3,
      labels: { formatter: (v: number) => v.toFixed(2) },
      title: { text: 'ระดับน้ำ (ม.รทก.)' },
    },
    tooltip: {
      x: { format: 'dd MMM yyyy HH:mm' },
      y: { formatter: (v: number) => `${v.toFixed(2)} ม.รทก.` },
    },
    annotations: {
      xaxis: [{
        x: tofTs,
        borderColor: '#FF0000',
        label: { position: 'top', offsetY: -10, borderColor: '#000', style: { color: '#fff', background: '#FF0000', fontSize: '14px' }, text: 'TOF 08:00' },
      }],
      yaxis: yAnnotations,
    },
    legend: { show: false },
    responsive: [{ breakpoint: 600, options: { chart: { toolbar: { show: false } }, xaxis: { tickAmount: 4 } } }],
  };
}

// ─── Component ────────────────────────────────────────────────

const WaterForecastChart: React.FC<Props> = ({ today, archive }) => {
  const theme  = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const [viewMode, setViewMode] = useState<ViewMode>('all');
  const [period, setPeriod] = useState<ChartPeriod>('full');
  const [selectedStation,  setSelectedStation]  = useState<string>('YR.05');

  const tofTs = forecastStartTs(today?.date);
  const yesterdayTofTs = tofTs - DAY_MS;
  const yesterdayDate = new Date(yesterdayTofTs).toISOString().slice(0, 10);
  const yesterday = archive.find(snapshot => snapshot.date === yesterdayDate);

  const allSeriesMap = useMemo(() => {
    const beforeTof = tofTs - HOUR_MS;
    return Object.fromEntries(stations.map(station => {
      const todayPoints = today?.points ?? [];
      const history = stationPoints(todayPoints, station, -Infinity, beforeTof);
      const firstTime = history[0]?.x;
      const firstDayTof = firstTime === undefined
        ? -Infinity
        : forecastStartTs(new Date(firstTime).toISOString().slice(0, 10));
      const modelHistory = firstTime !== undefined && firstTime >= firstDayTof - HOUR_MS && firstTime < firstDayTof
        ? history.filter(({ x }) => x >= firstDayTof)
        : history;
      const forecast = stationPoints(todayPoints, station, tofTs, Infinity);
      const previousForecast = stationPoints(
        yesterday?.points ?? [], station, yesterdayTofTs, Infinity,
      ).filter(({ x }) => x < beforeTof || x >= tofTs);

      const series = [
        { name: MODEL_HISTORY_LABEL, data: modelHistory },
        { name: CURRENT_FORECAST_LABEL, data: forecast },
      ];
      if (previousForecast.length) {
        series.push({ name: `พยากรณ์รอบ ${yesterdayDate}`, data: previousForecast });
      }

      return [station, series];
    }));
  }, [today, yesterday, yesterdayDate, yesterdayTofTs, tofTs]);

  const graphSeries = Object.values(allSeriesMap);
  const hasYesterdayForecast = graphSeries.some(series => series.length === 3);
  const { firstPoint, lastPoint, latestForecastEnd } = useMemo(() => {
    let firstPoint = tofTs;
    let lastPoint = tofTs;
    let latestForecastEnd = -Infinity;
    for (const series of Object.values(allSeriesMap)) {
      for (const { data } of series) {
        if (!data.length) continue;
        firstPoint = Math.min(firstPoint, data[0].x);
        lastPoint = Math.max(lastPoint, data[data.length - 1].x);
      }
      const forecast = series[1].data;
      if (forecast.length) latestForecastEnd = Math.max(latestForecastEnd, forecast[forecast.length - 1].x);
    }
    return { firstPoint, lastPoint, latestForecastEnd };
  }, [allSeriesMap, tofTs]);

  const range = {
    min: period === 'forecast' ? tofTs : firstPoint,
    max: period === 'history' ? tofTs : lastPoint,
  };
  function stationChart(code: string, height: number) {
    const series = allSeriesMap[code];
    const info = THRESHOLD_MAP.get(code);
    const options: ApexOptions = {
      ...buildOptions(code, series.flatMap(item => item.data), isDark, tofTs, range),
      colors: SERIES_COLORS.slice(0, series.length),
      stroke: { width: [3, 3, 2], curve: 'smooth', dashArray: [0, 8, 4] },
    };

    return (
      <Paper component="figure" variant="outlined" sx={{ m: 0, p: { xs: 0.75, sm: 1.5 }, minWidth: 0,
        borderRadius: 3, bgcolor: waterTone('blue', theme.palette.mode).tint }}>
        <Typography component="figcaption" variant="body2" fontWeight={700} sx={{ px: 0.75, pt: 0.75 }}>
          สถานี {code}{info?.location && ` · ${info.location}`}
        </Typography>
        {period !== 'forecast' && series[0].data.length === 0 && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', px: 0.75 }}>
            ไม่มีข้อมูลแบบจำลองในช่วงย้อนหลัง
          </Typography>
        )}
        <ReactApexChart options={options} series={series} type="line" height={height} />
      </Paper>
    );
  }

  if (!today && archive.length === 0) return <ForecastSkeleton section="forecast" />;

  return (
    <Stack spacing={1.5} sx={{ minWidth: 0 }}>
      <Box>
        <Typography component="h2" sx={{ fontWeight: 700, fontSize: { xs: '1.05rem', md: '1.25rem' } }}>
          ผลการพยากรณ์ระดับน้ำ
        </Typography>
        <Typography variant="body2" color="text.secondary">
          ระดับน้ำ (ม.รทก.) · รอบพยากรณ์เริ่มเวลา 08:00 น. (TOF)
          {Number.isFinite(latestForecastEnd) && ` · ข้อมูลถึง ${modelDateTime.format(latestForecastEnd)} น.`}
        </Typography>
      </Box>

      <Box sx={{ ...overviewMenu, alignItems: 'center', justifyContent: 'space-between' }}>
        <Box role="group" aria-label="การแสดงกราฟสถานี" sx={overviewMenu}>
          {([{ value: 'all', label: 'แสดงทั้งหมด' }, { value: 'single', label: 'เลือกรายสถานี' }] as const).map(item => (
            <ToggleButton key={item.value} value={item.value} selected={item.value === viewMode}
              size="small" onChange={() => setViewMode(item.value)} sx={overviewPill}>{item.label}</ToggleButton>
          ))}
        </Box>
        <Box role="group" aria-label="ช่วงเวลาของกราฟ" sx={overviewMenu}>
          {([
            { value: 'full', label: 'ทั้งหมด' }, { value: 'history', label: 'ย้อนหลัง' },
            { value: 'forecast', label: 'ช่วงพยากรณ์' },
          ] as const).map(item => (
            <ToggleButton key={item.value} value={item.value} selected={item.value === period}
              size="small" onChange={() => setPeriod(item.value)} sx={overviewPill}>{item.label}</ToggleButton>
          ))}
        </Box>
      </Box>

      <Box aria-label="คำอธิบายเส้นกราฟ" sx={{ ...overviewMenu, alignItems: 'center', columnGap: 2, py: 0.5 }}>
        {[MODEL_HISTORY_LABEL, CURRENT_FORECAST_LABEL, ...(hasYesterdayForecast ? [`พยากรณ์รอบ ${yesterdayDate}`] : [])].map((label, index) => (
          <Stack key={label} direction="row" alignItems="center" spacing={0.75}>
            <Box aria-hidden sx={{ width: 27, borderTop: `${index === 2 ? 2 : 3}px ${index ? 'dashed' : 'solid'} ${SERIES_COLORS[index]}` }} />
            <Typography variant="caption">{label}</Typography>
          </Stack>
        ))}
      </Box>

      {viewMode === 'all' ? (
        <Grid container spacing={{ xs: 1.25, md: 2 }}>
          {stations.map(code => (
            <Grid size={{ xs: 12, sm: 6, lg: 4 }} sx={{ minWidth: 0 }} key={code}>
              {stationChart(code, 350)}
            </Grid>
          ))}
        </Grid>
      ) : (
        <>
          <Select size="small" value={selectedStation} onChange={event => setSelectedStation(event.target.value)}
            inputProps={{ 'aria-label': 'เลือกสถานีพยากรณ์' }} sx={{ ...overviewPill, px: 0, width: { xs: '100%', sm: 'auto' }, alignSelf: 'flex-start' }}>
            {stations.map(code => (
              <MenuItem key={code} value={code}>{code} · {THRESHOLD_MAP.get(code)?.location}</MenuItem>
            ))}
          </Select>
          {stationChart(selectedStation, 410)}
        </>
      )}
    </Stack>
  );
};

export default WaterForecastChart;
