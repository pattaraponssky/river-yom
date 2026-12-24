import MobileStationReadings from "./MobileStationReadings";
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
  IconButton,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import { API_URL, Path_URL } from '../../lib/utility';
import { textStyle } from '../../theme/style';
import { useTheme } from '@mui/material';
import { StationReadingChange } from '@/components/Data/StationReadingChange';
import { thaiTodayYMD } from '@/components/hooks/useRasData';
import SourceIcon from '@mui/icons-material/Source';

interface TeleData {
  sta_name: string;
  sta_code: string;
  datetime: string | null;
  wl: number;
  rain_mm: number;
  discharge: number;
}

export interface DashboardTeleReading {
  sta_code: string;
  datetime: string | null;
  wl: number | null;
  discharge: number | null;
}

const TeleCard: React.FC<{ previous: Record<string, DashboardTeleReading> }> = ({ previous }) => {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [data, setData] = useState<TeleData[]>([]);
  const [totalDcToday, setTotalDcToday] = useState<number>(0);
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const primary = theme.palette.primary.main;
  const secondary = theme.palette.secondary.main;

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
        const fetchedData = json.data.map((d: any) => ({
          sta_name: d.sta_name,
          sta_code: d.sta_code,
          datetime: d.datetime,
          wl: parseFloat(d.wl),
          rain_mm: parseFloat(d.rain_mm),
          discharge: parseFloat(d.discharge),
        }));
        setData(fetchedData);
        setStatus("ready");

        const total = fetchedData.reduce(
          (sum: number, d: TeleData) => sum + (d.discharge || 0),
          0
        );
        setTotalDcToday(total);
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("error");
      });
    return () => controller.abort();
  }, []);

  const numberFormat = (num: number, decimals = 2) => {
    if (isNaN(num)) return "-";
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
            <Typography component="span" sx={{ display: { xs: "none", sm: "inline" }, fontWeight: "bold", fontSize: { sm: "0.85rem", md: "1.1rem" }, fontFamily: "Prompt", color: "text.secondary", ml: 1 }}>
              (ข้อมูลตรวจวัดเวลา 07:00 น.)
            </Typography>
             {/* <Tooltip title="แหล่งที่มาของข้อมูล">
                <IconButton
                  size="medium"
                  sx={{ ml: 1 }}
                  onClick={() =>
                    window.open(
                      'https://hyd-app-db.rid.go.th/',
                      '_blank'
                    )
                  }
                >
                  <SourceIcon fontSize="medium" />
                </IconButton>
            </Tooltip> */}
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
              <Grid size={{ xs: 6 }}>
                <Typography sx={textStyle}>สถานีโทรมาตรทั้งหมด</Typography>
              </Grid>
              <Grid size={{ xs: 3 }} textAlign="center">
                <Typography 
                  sx={{
                    fontWeight: 800,
                    fontSize: { xs: '1.05rem', sm: '1.4rem' },
                    background: `linear-gradient(90deg, ${primary}, ${secondary})`,
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                  }}
                >
                  {/* {data.length} */}
                  6
                </Typography>
              </Grid>
              <Grid size={{ xs: 3 }} textAlign="right">
                <Typography sx={{ color: "gray",...textStyle }}>สถานี</Typography>
              </Grid>

              <Grid size={{ xs: 6 }}>
                <Typography sx={textStyle}>ปริมาณน้ำท่ารายวันรวม</Typography>
              </Grid>
              <Grid size={{ xs: 3 }} textAlign="center">
                <Typography 
                    sx={{
                      fontWeight: 800,
                      fontSize: { xs: '1.05rem', sm: '1.4rem' },
                      background: `linear-gradient(90deg, ${primary}, ${secondary})`,
                      WebkitBackgroundClip: 'text',
                      WebkitTextFillColor: 'transparent',
                    }}
                  >
                  {/* {numberFormat(totalDcToday, 2)} */}
                  131.20
                </Typography>
              </Grid>
              <Grid size={{ xs: 3 }} textAlign="right">
                <Typography sx={{ color: "gray",...textStyle }}>ลบ.ม./วินาที</Typography>
              </Grid>

              <Grid size={{ xs: 6 }}>
                <Typography sx={textStyle}>ปริมาณฝนเฉลี่ย</Typography>
              </Grid>
              <Grid size={{ xs: 3 }} textAlign="center">
                <Typography 
                    sx={{
                      fontWeight: 800,
                      fontSize: { xs: '1.05rem', sm: '1.4rem' },
                      background: `linear-gradient(90deg, ${primary}, ${secondary})`,
                      WebkitBackgroundClip: 'text',
                      WebkitTextFillColor: 'transparent',
                    }}
                  >
                  {/* {numberFormat(totalDcToday, 2)} */}
                  12.34
                </Typography>
              </Grid>
              <Grid size={{ xs: 3 }} textAlign="right">
                <Typography sx={{ color: "gray",...textStyle }}>มม.</Typography>
              </Grid>
            </Grid>
          </Paper>

          <MobileStationReadings label="ข้อมูลสถานีโทรมาตร" status={status} stations={data.map(tele => ({
            code: tele.sta_code,
            name: tele.sta_name,
            datetime: tele.datetime,
            metrics: [
              { label: 'ระดับน้ำ', value: numberFormat(tele.wl), unit: 'ม.รทก.', comparison: comparison(tele, 'wl') },
              { label: 'อัตราการไหล', value: numberFormat(tele.discharge), unit: 'ลบ.ม./วินาที', comparison: comparison(tele, 'discharge') },
              { label: 'ปริมาณน้ำฝน', value: numberFormat(tele.rain_mm), unit: 'มม.' },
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
                  <TableCell align="center" sx={{ color: "white",...textStyle ,fontWeight: "bold",whiteSpace: "nowrap",}}>
                    ระดับน้ำ
                    <br />
                    <Typography sx={{ color: "white", fontSize:"0.8rem",fontWeight: "bold",fontFamily:"Prompt" }}>
                      (ม.รทก.)
                    </Typography>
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
                <DashboardTableStatus columns={5} loading={status === "loading"} error={status === "error"} empty={data.length === 0} />
                {data.map(tele => (
                    <TableRow key={tele.sta_code} hover>
                      <TableCell sx={{...textStyle,lineHeight:{md:"2.2rem",xs:"1.2rem",whiteSpace: "nowrap",}}}>{tele.sta_name}</TableCell>
                      <TableCell sx={{...textStyle,lineHeight:{md:"2.2rem",xs:"1.2rem"}}}>{tele.sta_code}</TableCell>
                      <TableCell sx={{...textStyle,lineHeight:{md:"1.4rem",xs:"1.2rem"}}} align="center" style={{ justifyContent: 'center' }}>
                        {numberFormat(tele.wl, 2)}
                        {comparison(tele, 'wl')}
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
