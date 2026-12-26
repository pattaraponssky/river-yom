import { compareToBank, getBankLevel, TELE_WARN_LEVELS } from "@/lib/warnLevels";
import MobileStationReadings, { ReadingTime, dailyWaterStatus, WaterStatusBadge } from "./MobileStationReadings";
import DashboardTableStatus from "./DashboardTableStatus";
import React, { useEffect, useState } from "react";
import {
  alpha,
  Avatar,
  Box,
  Card,
  CardContent,
  Divider,
  Grid,
  Paper,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { API_URL, Path_URL } from '../../lib/utility';
import { textStyle } from '../../theme/style';
import { useTheme } from '@mui/material';
import { StationReadingChange } from '@/components/Data/StationReadingChange';
import { thaiTodayYMD } from '@/components/hooks/useRasData';

interface TeleData {
  sta_name: string;
  sta_code: string;
  datetime: string | null;
  wl: number;
  rain_mm: number;
  discharge: number;
}

type TeleApiRow = Omit<TeleData, "wl" | "rain_mm" | "discharge"> &
  Record<"wl" | "rain_mm" | "discharge", number | string | null>;

export interface DashboardTeleReading {
  sta_code: string;
  datetime: string | null;
  wl: number | null;
  discharge: number | null;
}

const TeleCard: React.FC<{ previous: Record<string, DashboardTeleReading> }> = ({ previous }) => {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [data, setData] = useState<TeleData[]>([]);
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const primary = theme.palette.primary.main;

  const cardColor = isDark
    ? `linear-gradient(135deg, ${theme.palette.background.paper}88, ${theme.palette.background.paper}cc)` // โปร่งแสงเข้ม
    : "#E3F2FD"; // ใช้ gradient เดิมใน light

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_URL}/api/daily/tele`, { signal: controller.signal })
      .then(res => {
        if (!res.ok) throw new Error(`daily/tele failed: ${res.status}`);
        return res.json();
      })
      .then((json) => {
        if (controller.signal.aborted) return;
        const fetchedData = json.data.map((d: TeleApiRow) => ({
          sta_name: d.sta_name,
          sta_code: d.sta_code,
          datetime: d.datetime,
          wl: parseFloat(String(d.wl ?? "")),
          rain_mm: parseFloat(String(d.rain_mm ?? "")),
          discharge: parseFloat(String(d.discharge ?? "")),
        }));
        setData(fetchedData);
        setStatus("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("error");
      });
    return () => controller.abort();
  }, []);

  const numberFormat = (num: number, decimals = 2) => {
    if (!Number.isFinite(num)) return "—";
    return num.toLocaleString(undefined, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  };

  const today = thaiTodayYMD();

  function comparison(tele: TeleData, metric: 'wl' | 'discharge') {
    const yesterday = tele.datetime?.slice(0, 10) === today ? previous[tele.sta_code] : undefined;
    return <StationReadingChange value={tele[metric]} previous={yesterday?.[metric]}
      history={{ type: 'tele', metric, stationCode: tele.sta_code, currentTime: tele.datetime, previousTime: yesterday?.datetime }}
      unit={metric === 'wl' ? 'ม.' : 'ลบ.ม./วินาที'} compact />;
  }

  const stations = data.map(tele => {
    const bank = getBankLevel(TELE_WARN_LEVELS, tele.sta_code);
    const bankComparison = Number.isFinite(tele.wl) ? compareToBank(TELE_WARN_LEVELS, tele.sta_code, tele.wl) : undefined;
    return {
      ...tele,
      waterStatus: dailyWaterStatus(TELE_WARN_LEVELS, tele.sta_code, tele.wl),
      bankLevel: bank === undefined ? null : numberFormat(bank),
      bankDifference: bankComparison?.label ?? null,
      bankDifferenceColor: bankComparison?.over ? 'error.main' : bankComparison && bankComparison.diff < 0
        ? 'success.main' : 'text.primary',
    } as const;
  }).sort((a, b) => (b.waterStatus?.priority ?? -1) - (a.waterStatus?.priority ?? -1));

  const discharges = data.map(row => row.discharge).filter(Number.isFinite);
  const rainReadings = data.map(row => row.rain_mm).filter(Number.isFinite);
  const totalDischarge = discharges.length ? discharges.reduce((sum, value) => sum + value, 0) : null;
  const averageRain = rainReadings.length ? rainReadings.reduce((sum, value) => sum + value, 0) / rainReadings.length : null;
  const summaryMetrics = [
    { label: 'สถานีที่มีข้อมูลตรวจวัด', value: data.filter(row =>
      [row.wl, row.discharge, row.rain_mm].some(Number.isFinite)).length, unit: 'สถานี' },
    { label: 'อัตราการไหลรวม', value: totalDischarge === null ? null : numberFormat(totalDischarge), unit: 'ลบ.ม./วินาที' },
    { label: 'ปริมาณฝนเฉลี่ย', value: averageRain === null ? null : numberFormat(averageRain), unit: 'มม.' },
  ];

  return (
    <Box sx={{ mx: "auto", mb: { xs: 1.5, sm: 2 } }}>
      <Card sx={{ borderRadius: { xs: 2, sm: 3 }, boxShadow: 2 }}>
        <CardContent sx={{ p: { xs: 1.5, sm: 2 }, "&:last-child": { pb: { xs: 1.5, sm: 2 } } }}>
          {/* Header */}
          <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", rowGap: 0.5, mb: { xs: 1.25, sm: 2 } }}>
            <Avatar
              src={`${Path_URL}/images/icons/tele_station_icon.png`}
               sx={{
                    width: { xs: 32, sm: 40, md: 45 },
                    height: { xs: 32, sm: 40, md: 45 },
                    boxShadow: `0 4px 12px ${alpha(primary, 0.4)}`,
                    mr: { xs: 1.25, sm: 2 },
                }}
            />
            <Typography 
               component="h3"
               sx={{ fontWeight: "bold", fontSize: { xs: "0.9rem", sm: "1.05rem", md: "1.4rem" }, fontFamily: "Prompt" }}
            >
              สถานีติดตั้งโครงการพื้นที่ฝั่งขวาแม่น้ำยม
            </Typography>
          </Box>

          <Divider sx={{ mb: { xs: 1.25, sm: 2 } }} />

          {/* Summary Card */}
           <Paper
            variant="outlined"
            sx={{
              bgcolor: cardColor,
              borderColor: "rgba(0,0,0,0.05)",
              mb: { xs: 1.25, sm: 2 },
              borderRadius: 2,
              p: { xs: 1.25, sm: 2 },
            }}
          >
            <Grid container spacing={1} alignItems="center">
              {summaryMetrics.map(({ label, value, unit }) => (
                <React.Fragment key={label}>
                  <Grid size={6}><Typography sx={textStyle}>{label}</Typography></Grid>
                  <Grid size={3} textAlign="center">
                    <Typography fontWeight={800} sx={{ overflowWrap: 'anywhere', fontVariantNumeric: 'tabular-nums' }}>
                      {status === 'loading' ? <Skeleton width={44} sx={{ mx: 'auto' }} /> : status === 'ready' ? value ?? '—' : '—'}
                    </Typography>
                  </Grid>
                  <Grid size={3} textAlign="right"><Typography color="text.secondary" sx={textStyle}>{unit}</Typography></Grid>
                </React.Fragment>
              ))}
            </Grid>
          </Paper>

          <MobileStationReadings label="ข้อมูลสถานีโทรมาตร" status={status} stations={stations.map(tele => ({
            code: tele.sta_code,
            name: tele.sta_name,
            datetime: tele.datetime,
            waterStatus: tele.waterStatus,
            metrics: [
              { label: 'ระดับน้ำ', value: Number.isFinite(tele.wl) ? numberFormat(tele.wl) : null, unit: 'ม.รทก.', fullWidth: true },
              { label: 'ระดับตลิ่ง', value: tele.bankLevel, unit: 'ม.รทก.' },
              { label: 'สูง/ต่ำ (ม.) ระดับตลิ่ง', value: tele.bankDifference, unit: '', color: tele.bankDifferenceColor },
            ],
            details: [
              { label: 'ระดับน้ำเทียบเมื่อวาน', value: Number.isFinite(tele.wl) ? numberFormat(tele.wl) : null, unit: 'ม.รทก.', comparison: comparison(tele, 'wl') },
              { label: 'อัตราการไหล', value: Number.isFinite(tele.discharge) ? numberFormat(tele.discharge) : null, unit: 'ลบ.ม./วินาที', comparison: comparison(tele, 'discharge') },
              { label: 'ปริมาณน้ำฝน', value: Number.isFinite(tele.rain_mm) ? numberFormat(tele.rain_mm) : null, unit: 'มม.' },
            ],
          }))} />

          {/* Table */}
          <TableContainer
            component={Paper}
            sx={{
              display: { xs: "none", md: "block" },
              borderRadius: 2,
              boxShadow: 1,
            }}
          >
            <Table size="small" sx={{ minWidth: { xs: 540, md: "100%" } }}>
              <TableHead >
                 <TableRow
                    sx={{
                      background: `linear-gradient(90deg, ${primary}, #01579B)`,
                    }}
                  >
                  <TableCell align="center" sx={{ color: "white",...textStyle, fontWeight: "bold" }}>
                    สถานี
                  </TableCell>
                  <TableCell align="center" sx={{ color: "white",...textStyle, fontWeight: "bold" }}>
                    รหัส
                  </TableCell>
                  <TableCell align="center" sx={{ color: "white", ...textStyle, fontWeight: "bold", whiteSpace: "nowrap" }}>
                    ระดับตลิ่ง
                    <br />
                    (ม.รทก.)
                  </TableCell>
                  <TableCell align="center" sx={{ color: "white",...textStyle ,fontWeight: "bold",whiteSpace: "nowrap",}}>
                    ระดับน้ำ
                    <br />
                    <Typography sx={{ color: "white", fontSize:"0.8rem",fontWeight: "bold",fontFamily:"Prompt" }}>
                      (ม.รทก.)
                    </Typography>
                  </TableCell>
                  <TableCell align="center" sx={{ color: "white", ...textStyle, fontWeight: "bold", whiteSpace: "nowrap" }}>
                    <Box component="span" sx={{ color: '#ffe0e0' }}>สูง</Box>
                    {'/'}
                    <Box component="span" sx={{ color: '#ceffdb' }}>ต่ำ</Box>
                    {' (ม.)'}
                    <br />
                    ระดับตลิ่ง
                  </TableCell>
                   <TableCell align="center" sx={{ color: "white",...textStyle,fontWeight: "bold",whiteSpace: "nowrap", }}>
                    อัตราการไหล
                    <br />
                    <Typography sx={{ color: "white", fontSize:"0.8rem",fontWeight: "bold",fontFamily:"Prompt" }}>
                      (ลบ.ม./วินาที)
                    </Typography>
                  </TableCell>
                  <TableCell align="center" sx={{ color: "white",...textStyle,fontWeight: "bold" ,}}>
                    ปริมาณน้ำฝน
                    <br />
                    <Typography sx={{ color: "white", fontSize:"0.8rem",fontWeight: "bold",fontFamily:"Prompt",whiteSpace: "nowrap", }}>
                      (มม.)
                    </Typography>
                  </TableCell>
                </TableRow>
              </TableHead>

              <TableBody aria-busy={status === "loading"}>
                <DashboardTableStatus columns={7} loading={status === "loading"} error={status === "error"} empty={data.length === 0} />
                {stations.map(tele => (
                    <TableRow key={tele.sta_code} hover>
                      <TableCell sx={{ ...textStyle, whiteSpace: "normal" }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.5 }}>
                          {tele.sta_name}
                          <WaterStatusBadge status={tele.waterStatus} />
                        </Box>
                        <ReadingTime datetime={tele.datetime} />
                      </TableCell>
                      <TableCell sx={{...textStyle,lineHeight:{md:"2.2rem",xs:"1.2rem"}}}>{tele.sta_code}</TableCell>
                      <TableCell align="center" sx={textStyle}>{tele.bankLevel ?? '—'}</TableCell>
                      <TableCell sx={{...textStyle,lineHeight:{md:"1.4rem",xs:"1.2rem"}}} align="center" style={{ justifyContent: 'center' }}>
                        {numberFormat(tele.wl, 2)}
                        {comparison(tele, 'wl')}
                      </TableCell>
                      <TableCell align="center" sx={{ ...textStyle, color: tele.bankDifferenceColor, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                        {tele.bankDifference ?? '—'}
                      </TableCell>
                      <TableCell sx={{...textStyle,lineHeight:{md:"1.4rem",xs:"1.2rem"}}} align="center" style={{ justifyContent: 'center' }}>
                        {numberFormat(tele.discharge, 2)}
                        {comparison(tele, 'discharge')}
                      </TableCell>
                      <TableCell sx={{...textStyle,lineHeight:{md:"2.2rem",xs:"1.2rem"}}} align="center">{numberFormat(tele.rain_mm, 2)}</TableCell>
                    </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>
    </Box>
  );
};

export default TeleCard;
