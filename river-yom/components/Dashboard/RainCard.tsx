import { readingNumber } from "@/components/HydroMap/utils/readingUtils";
import MobileStationReadings, { ReadingTime } from "./MobileStationReadings";
import DashboardTableStatus from "./DashboardTableStatus";
import { Skeleton } from "@mui/material";
import React, { useEffect, useState } from "react";
import {
  Avatar,
  Card,
  CardContent,
  CardHeader,
  Divider,
  Grid,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Typography,
  Box,
  Paper,
  alpha,
  IconButton,
  Tooltip,
} from "@mui/material";
import { API_URL, Path_URL } from '../../lib/utility';
import { textStyle } from '../../theme/style';
import { useTheme } from '@mui/material';
import SourceIcon from '@mui/icons-material/Source';

interface RainData {
  no: number;
  sta_code: string;
  name: string;
  province: string;
  lat: string;
  long: string;
  date: string;
  datetime?: string | null;
  rain_mm: string | number | null;
  rain_sum: string | number | null;
}

const RainCard: React.FC = () => {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [dataRain, setDataRain] = useState<RainData[]>([]);
  const [sumRainToday, setSumRainToday] = useState<number>(0);
  const [avgRainSum, setAvgRainSum] = useState<number>(0);
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const primary = theme.palette.primary.main;
  const secondary = theme.palette.secondary.main;

  const cardColor = isDark
    ? `linear-gradient(135deg, ${theme.palette.background.paper}88, ${theme.palette.background.paper}cc)` // โปร่งแสงเข้ม
    : "#E3F2FD"; // ใช้ gradient เดิมใน light

  // ดึงข้อมูลจาก API
  useEffect(() => {
    const controller = new AbortController();
    const fetchRainData = async () => {
      try {
        const res = await fetch(`${API_URL}/api/daily/rain`, { signal: controller.signal });
        if (!res.ok) throw new Error(`daily/rain failed: ${res.status}`);
        const json = await res.json();

        if (controller.signal.aborted) return;
        if (!Array.isArray(json?.data)) throw new Error("Invalid daily/rain response");
        setDataRain(json.data);

        const totalRain = json.data.reduce(
          (sum: number, r: RainData) => sum + parseFloat(String(r.rain_mm || "0")),
          0
        );
        const totalRainSum = json.data.reduce((sum: number, r: RainData) => {
          const value = String(r.rain_sum ?? "0").replace(/,/g, "");
          return sum + parseFloat(value || "0");
        }, 0);

        setSumRainToday(totalRain / json.data.length || 0);
        setAvgRainSum(totalRainSum / json.data.length || 0);
        setStatus("ready");
      } catch {
        if (!controller.signal.aborted) setStatus("error");
      }
    };

    void fetchRainData();
    return () => controller.abort();
  }, []);

  const numberFormat = (value: number | string | null, decimals = 2) => {
    const number = parseFloat(String(value ?? '').replace(/,/g, ''));
    return Number.isFinite(number) ? number.toLocaleString("th-TH", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }) : '—';
  };


  const stations = dataRain.map(row => ({
    ...row,
    dailyRain: readingNumber(row.rain_mm),
    accumulatedRain: readingNumber(String(row.rain_sum ?? '').replace(/,/g, '')),
  })).sort((a, b) => (b.dailyRain ?? -Infinity) - (a.dailyRain ?? -Infinity));

  return (
    <Box sx={{ mx: "auto", mb: { xs: 1.5, sm: 2 } }}>
      <Card sx={{ borderRadius: { xs: 2, sm: 3 }, boxShadow: 2 }}>
        <CardHeader
            disableTypography
          sx={{ px: { xs: 1.5, sm: 2 }, py: { xs: 1.25, sm: 2 }, "& .MuiCardHeader-avatar": { mr: { xs: 1.25, sm: 2 } } }}
          avatar={
            <Avatar
              src={`${Path_URL}/images/icons/rain_station_icon.png`}
               sx={{
                  width: { xs: 32, sm: 40, md: 45 },
                  height: { xs: 32, sm: 40, md: 45 },
                  boxShadow: `0 4px 12px ${alpha(primary, 0.4)}`,
                }}
            />
          }
          title={
            <Typography component="h3"
              sx={{
                fontWeight: "bold",
                fontSize: { xs: "0.9rem", sm: "1.05rem", md: "1.4rem" },
                fontFamily: "Prompt",
              }}
            >
              สถานีวัดน้ำฝน
              <Typography component="span" sx={{ display: { xs: "none", sm: "inline" }, fontWeight: "bold", fontSize: { sm: "0.85rem", md: "1.1rem" }, fontFamily: "Prompt", color: "text.secondary", ml: 1 }}>
                <Tooltip title="แหล่งที่มาของข้อมูล">
                    <IconButton
                      size="small"
                      sx={{ ml: { xs: 0.5, sm: 1 }, p: 0.5 }}
                      onClick={() =>
                        window.open(
                          'http://hydro-2.rid.go.th/',
                          '_blank'
                        )
                      }
                    >
                      <SourceIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
              </Typography>
              
            </Typography>
          }
        />
        <Divider />

        <CardContent sx={{ p: { xs: 1.5, sm: 2 }, "&:last-child": { pb: { xs: 1.5, sm: 2 } } }}>
          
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
            
            <Grid container alignItems="center" spacing={1}>
              {/* ฝนเฉลี่ยวันนี้ */}
              <Grid size={{ xs: 6 }}>
                <Typography sx={textStyle}>ฝนเฉลี่ยรอบล่าสุด</Typography>
              </Grid>
              <Grid size={{ xs: 3 }} textAlign="center">
                <Typography 
                    sx={{
                      fontWeight: 800,
                      fontSize: { xs: '1.05rem', sm: '1.3rem' },
                      background: `linear-gradient(90deg, ${primary}, ${secondary})`,
                      WebkitBackgroundClip: 'text',
                      WebkitTextFillColor: 'transparent',
                    }}
                  >
                  {status === "loading" ? <Skeleton width={48} sx={{ mx: "auto" }} /> : status === "error" || dataRain.length === 0 ? "—" : numberFormat(sumRainToday, 2)}
                </Typography>
              </Grid>
              <Grid size={{ xs: 3 }} textAlign="right">
                <Typography color="gray">มม.</Typography>
              </Grid>

              {/* ฝนสะสมเฉลี่ย */}
              <Grid size={{ xs: 6 }}>
                <Typography sx={textStyle}>ฝนสะสมเฉลี่ยตั้งแต่ 1 ม.ค.</Typography>
              </Grid>
              <Grid size={{ xs: 3 }} textAlign="center">
                <Typography 
                    sx={{
                      fontWeight: 800,
                      fontSize: { xs: '1.05rem', sm: '1.3rem' },
                      background: `linear-gradient(90deg, ${primary}, ${secondary})`,
                      WebkitBackgroundClip: 'text',
                      WebkitTextFillColor: 'transparent',
                    }}
                  >
                  {status === "loading" ? <Skeleton width={48} sx={{ mx: "auto" }} /> : status === "error" || dataRain.length === 0 ? "—" : numberFormat(avgRainSum, 2)}
                </Typography>
              </Grid>
              <Grid size={{ xs: 3 }} textAlign="right">
                <Typography sx={textStyle} color="gray">
                  มม.
                </Typography>
              </Grid>
            </Grid>
          </Paper>

          <MobileStationReadings label="ข้อมูลสถานีวัดฝน" status={status} stations={stations.map(row => ({
            code: row.sta_code,
            name: row.name,
            province: row.province,
            datetime: row.datetime,
            metrics: [
              { label: 'ฝนรอบล่าสุด', value: row.dailyRain === null ? null : numberFormat(row.dailyRain), unit: 'มม.' },
            ],
            details: [
              { label: 'ฝนสะสมตั้งแต่ 1 ม.ค.', value: row.accumulatedRain === null ? null : numberFormat(row.accumulatedRain), unit: 'มม.' },
            ],
          }))} />

          {/* ตารางข้อมูลสถานี */}
          <Card variant="outlined" sx={{ display: { xs: "none", md: "block" }, borderRadius: 2, overflow: "auto" }}>
            <Table size="small" sx={{ minWidth: { xs: 420, md: "100%" } }}>
              <TableHead>
                 <TableRow
                    sx={{
                      background: `linear-gradient(90deg, ${primary}, #01579B)`,
                    }}
                  >
                  <TableCell
                    align="center"
                    sx={{ color: "white", fontWeight: "bold", ...textStyle }}
                  >
                    สถานีวัดน้ำฝน
                  </TableCell>
                  <TableCell
                    align="center"
                    sx={{ color: "white", fontWeight: "bold", ...textStyle }}
                  >
                    จังหวัด
                  </TableCell>
                  <TableCell
                    align="center"
                    sx={{ color: "white", fontWeight: "bold", ...textStyle, whiteSpace: "nowrap" }}
                  >
                    ปริมาณน้ำฝน
                    <br />
                    <Typography
                      sx={{
                        color: "white",
                        fontSize: "0.8rem",
                        fontWeight: "bold",
                        fontFamily: "Prompt",
                        
                      }}
                    >
                      (มม.)
                    </Typography>
                  </TableCell>
                    <TableCell align="center" sx={{ color: "white", ...textStyle, fontWeight: "bold",whiteSpace: "nowrap", }}>
                    ฝนสะสม
                    <br />
                    <Typography
                      sx={{
                        color: "white",
                        fontSize: "0.8rem",
                        fontWeight: "bold",
                        fontFamily: "Prompt",
                      }}
                    >
                      (มม.)
                    </Typography>
                  </TableCell>
                </TableRow>
              </TableHead>

              <TableBody aria-busy={status === "loading"}>
                <DashboardTableStatus columns={4} loading={status === "loading"} error={status === "error"} empty={dataRain.length === 0} />
                {stations.map(row => (
                  <TableRow key={row.sta_code} hover>
                    <TableCell sx={{...textStyle,whiteSpace: "normal",lineHeight:{md:"1.94rem",xs:"1.2rem"}}}>{row.name}<ReadingTime datetime={row.datetime} /></TableCell>
                    <TableCell sx={textStyle} align="center">
                      {row.province}
                    </TableCell>
                    <TableCell sx={textStyle} align="center">
                      {row.dailyRain === null ? "ไม่มีข้อมูล" : numberFormat(row.dailyRain)}
                    </TableCell>
                    <TableCell sx={textStyle} align="center">
                      {row.accumulatedRain === null ? "ไม่มีข้อมูล" : numberFormat(row.accumulatedRain)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </CardContent>
      </Card>
    </Box>
  );
};

export default RainCard;
