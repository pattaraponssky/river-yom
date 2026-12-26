'use client';

import '@/app/globals.css';
import { Typography, Grid, Box, Button } from '@mui/material';
import DashboardCards, { type DailySummary } from './components/DashboardCard';
import  { useState, useEffect } from "react";
import { API_URL } from '../../lib/utility';
import HydroMap from './components/Map';
import StationWaterAlerts from './components/StationWaterAlerts';
import FlowCard from '../../components/Dashboard/FlowCard';
import RainCard from '../../components/Dashboard/RainCard';
import GateCard from '@/components/Dashboard/GateCard';
import FloatingMenu from '@/components/Dashboard/FloatingMenu';
import TeleCard, { type DashboardTeleReading } from '@/components/Dashboard/TeleCard';
import { thaiTodayYMD } from '@/components/hooks/useRasData';
import { dashboardMenus } from '@/lib/menuFloating';
import { overviewPill, WaterOverview } from '../waterOverview';
import { useClientDate } from '@/components/hooks/useClientDate';
import { useHydroData } from '@/components/HydroMap/hooks/useHydroData';

const BASE_PATH = "/river-yom";
const JsonPaths = [
  `${BASE_PATH}/data/River.geojson`,
  `${BASE_PATH}/data/ProjectArea.geojson`,
];

const dailySections = [
  { id: 'daily-tele', label: 'สถานีโครงการ' },
  { id: 'daily-flow', label: 'สถานีน้ำท่า' },
  { id: 'daily-rain', label: 'สถานีน้ำฝน' },
  { id: 'daily-gate', label: 'ประตูระบายน้ำ' },
];

const dailySectionStyle = { minWidth: 0, scrollMarginTop: '80px' };

export default function Dashboard() {
  const mapKey = process.env.NEXT_PUBLIC_LONGDO_MAP_KEY!;
  const stationData = useHydroData();
  const [summaryStatus, setSummaryStatus] = useState<"loading" | "ready" | "error">("loading");
  const [dailySummary, setDailySummary] = useState<DailySummary | null>(null);
  const [yesterdayTele, setYesterdayTele] = useState<Record<string, DashboardTeleReading>>({});
  const clientDate = useClientDate();

  // โหลด dailySummary
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_URL}/api/dailySummary`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`dailySummary failed: ${res.status}`);
        return res.json();
      })
      .then(json => {
        if (controller.signal.aborted) return;
        setDailySummary(json);
        setSummaryStatus("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) setSummaryStatus("error");
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const today = thaiTodayYMD();
    const previousDay = new Date(`${today}T00:00:00Z`);
    previousDay.setUTCDate(previousDay.getUTCDate() - 1);
    const yesterday = previousDay.toISOString().slice(0, 10);
    const controller = new AbortController();

    fetch(`${API_URL}/api/daily/tele/${yesterday}`, { signal: controller.signal })
      .then(res => res.ok ? res.json() : null)
      .then(json => {
        if (controller.signal.aborted || !Array.isArray(json?.data)) return;
        setYesterdayTele(Object.fromEntries(
          json.data
            .filter((row: DashboardTeleReading) => row.datetime?.slice(0, 10) === yesterday)
            .map((row: DashboardTeleReading) => [row.sta_code, row])
        ));
      })
      .catch(err => {
        if (!controller.signal.aborted) console.error(err);
      });
    return () => controller.abort();
  }, []);

  return (
    <WaterOverview title="ภาพรวมสถานการณ์น้ำ" date={clientDate}>
      <DashboardCards
        data={dailySummary}
        yesterdayYR05={yesterdayTele["YR.05"]}
        loading={summaryStatus === "loading"}
        error={summaryStatus === "error" ? "โหลดข้อมูลภาพรวมไม่สำเร็จ" : null}
      />
      <StationWaterAlerts data={stationData} />
      <Box id="map" sx={{ scrollMarginTop: '88px' }}>
        <HydroMap mapKey={mapKey} JsonPaths={JsonPaths} data={stationData} />
      </Box>
      <Box component="section" id="water-daily" aria-labelledby="daily-readings-title" sx={{ scrollMarginTop: '88px' }}>
        <Typography component="h2" id="daily-readings-title" sx={{ fontSize: '1.15rem', fontWeight: 700, mb: 1.5 }}>
          ข้อมูลตรวจวัดรายวัน
        </Typography>
        <Box component="nav" aria-label="ประเภทข้อมูลตรวจวัด" sx={{
          display: { xs: 'grid', sm: 'flex', md: 'none' },
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', flexWrap: 'wrap', gap: 0.75, mb: 1.5,
        }}>
          {dailySections.map(({ id, label }) => (
            <Button key={id} href={`#${id}`} variant="outlined"
              sx={{ ...overviewPill, bgcolor: 'background.paper', minWidth: 0 }}>{label}</Button>
          ))}
        </Box>
        <Grid container spacing={2}>
          <Grid id="daily-tele" size={12} sx={dailySectionStyle}>
            <TeleCard previous={yesterdayTele} />
          </Grid>
          <Grid id="daily-flow" size={{ xs: 12, md: 6 }} sx={dailySectionStyle}>
            <FlowCard
              flowStationsOverWl={dailySummary?.flow_stations_over_wl == null ? null : Number(dailySummary.flow_stations_over_wl)}
              summaryLoading={summaryStatus === "loading"}
            />
          </Grid>
          <Grid id="daily-rain" size={{ xs: 12, md: 6 }} sx={dailySectionStyle}>
            <RainCard />
          </Grid>
          <Grid id="daily-gate" size={12} sx={dailySectionStyle}>
            <GateCard />
          </Grid>
        </Grid>
      </Box>
      <FloatingMenu menus={dashboardMenus} />
    </WaterOverview>
  );
}
