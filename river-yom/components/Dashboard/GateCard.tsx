import MobileStationReadings, { ReadingTime } from "./MobileStationReadings";
import DashboardTableStatus from "./DashboardTableStatus";
import { Skeleton } from "@mui/material";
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
import SourceIcon from '@mui/icons-material/Source';

interface GateData {
  sta_name: string;
  sta_code: string;
  datetime?: string | null;
  wl_upper: number;
  wl_lower: number;
  discharge: number;
  rain_mm : number;
}

type GateApiRow = Omit<GateData, "wl_upper" | "wl_lower" | "discharge" | "rain_mm"> &
  Record<"wl_upper" | "wl_lower" | "discharge" | "rain_mm", number | string | null>;

const GateCard: React.FC = () => {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [data, setData] = useState<GateData[]>([]);
  const [totalDcToday, setTotalDcToday] = useState<number>(0);
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const primary = theme.palette.primary.main;
  const secondary = theme.palette.secondary.main;

  const cardColor = isDark
    ? `linear-gradient(135deg, ${theme.palette.background.paper}88, ${theme.palette.background.paper}cc)` // โปร่งแสงเข้ม
    : "#E3F2FD"; // ใช้ gradient เดิมใน light

  // Fetch API
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_URL}/api/daily/gate`, { signal: controller.signal })
      .then(res => {
        if (!res.ok) throw new Error(`daily/gate failed: ${res.status}`);
        return res.json();
      })
      .then((json) => {
        if (controller.signal.aborted) return;
        const fetchedData = json.data.map((d: GateApiRow) => ({
          sta_name: d.sta_name,
          sta_code: d.sta_code,
          datetime: d.datetime,
          wl_upper: parseFloat(String(d.wl_upper ?? "")),
          wl_lower: parseFloat(String(d.wl_lower ?? "")),
          discharge: parseFloat(String(d.discharge ?? "")),
          rain_mm: parseFloat(String(d.rain_mm ?? "")),
        }));
        setData(fetchedData);
        setStatus("ready");

        const total = fetchedData.reduce(
          (sum: number, d: GateData) => sum + (d.discharge || 0),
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
    if (!Number.isFinite(num)) return "—";
    return num.toLocaleString(undefined, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  };

  return (
    <Box sx={{ mx: "auto", mb: { xs: 1.5, sm: 2 } }}>
      <Card sx={{ borderRadius: { xs: 2, sm: 3 }, boxShadow: 2 }}>
        <CardContent sx={{ p: { xs: 1.5, sm: 2 }, "&:last-child": { pb: { xs: 1.5, sm: 2 } } }}>
          {/* Header */}
          <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", rowGap: 0.5, mb: { xs: 1.25, sm: 2 } }}>
            <Avatar
              src={`${Path_URL}/images/icons/gate_icon.png`}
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
              ประตูระบายน้ำ
            </Typography>
              <Tooltip title="แหล่งที่มาของข้อมูล">
                    <IconButton
                      size="small"
                      sx={{ ml: { xs: 0.5, sm: 1 }, p: 0.5 }}
                      onClick={() =>
                        window.open(
                          'http://wms-rio3.rid.go.th/thanangngam/',
                          '_blank'
                        )
                      }
                    >
                      <SourceIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
            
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
                <Typography sx={textStyle}>ประตูระบายน้ำทั้งหมด</Typography>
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
                  3
                </Typography>
              </Grid>
              <Grid size={{ xs: 3 }} textAlign="right">
                <Typography sx={{ color: "gray",...textStyle }}>ปตร.</Typography>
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
                  {status === "loading" ? <Skeleton width={48} sx={{ mx: "auto" }} /> : status === "error" || data.length === 0 ? "—" : numberFormat(totalDcToday, 2)}
                </Typography>
              </Grid>
              <Grid size={{ xs: 3 }} textAlign="right">
                <Typography sx={{ color: "gray",...textStyle }}>ลบ.ม./วินาที</Typography>
              </Grid>
            </Grid>
          </Paper>

          <MobileStationReadings label="ข้อมูลประตูระบายน้ำ" status={status} stations={data.map(gate => ({
            code: gate.sta_code,
            name: gate.sta_name,
            datetime: gate.datetime,
            metrics: [
              { label: 'ระดับน้ำเหนือประตู', value: Number.isFinite(gate.wl_upper) ? numberFormat(gate.wl_upper) : null, unit: 'ม.รทก.' },
              { label: 'ระดับน้ำท้ายประตู', value: Number.isFinite(gate.wl_lower) ? numberFormat(gate.wl_lower) : null, unit: 'ม.รทก.' },
            ],
            details: [
              { label: 'อัตราการระบาย', value: Number.isFinite(gate.discharge) ? numberFormat(gate.discharge) : null, unit: 'ลบ.ม./วินาที' },
              { label: 'ปริมาณน้ำฝน', value: Number.isFinite(gate.rain_mm) ? numberFormat(gate.rain_mm) : null, unit: 'มม.' },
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
            <Table size="small" sx={{ minWidth: { xs: 620, md: "100%" } }}>
              <TableHead >
                 <TableRow
                    sx={{
                      background: `linear-gradient(90deg, ${primary}, #01579B)`,
                    }}
                  >
                  <TableCell align="center" sx={{ color: "white",...textStyle, fontWeight: "bold" }}>
                    ประตูระบายน้ำ
                  </TableCell>
                  <TableCell align="center" sx={{ color: "white",...textStyle, fontWeight: "bold" }}>
                    รหัส
                  </TableCell>
                  <TableCell align="center" sx={{ color: "white",...textStyle ,fontWeight: "bold",whiteSpace: "nowrap",}}>
                    ระดับน้ำเหนือประตู
                    <br />
                    <Typography sx={{ color: "white", fontSize:"0.8rem",fontWeight: "bold",fontFamily:"Prompt" }}>
                      (ม.รทก.)
                    </Typography>
                  </TableCell>
                   <TableCell align="center" sx={{ color: "white",...textStyle,fontWeight: "bold",whiteSpace: "nowrap", }}>
                    ระดับน้ำท้ายประตู
                    <br />
                    <Typography sx={{ color: "white", fontSize:"0.8rem",fontWeight: "bold",fontFamily:"Prompt" }}>
                      (ม.รทก.)
                    </Typography>
                  </TableCell>
                  <TableCell align="center" sx={{ color: "white",...textStyle,fontWeight: "bold" ,}}>
                    ปริมาณน้ำ
                    <br />
                    <Typography sx={{ color: "white", fontSize:"0.8rem",fontWeight: "bold",fontFamily:"Prompt",whiteSpace: "nowrap", }}>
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
                <DashboardTableStatus columns={6} loading={status === "loading"} error={status === "error"} empty={data.length === 0} />
                {data.map((gate, i) => {
                  return (
                    <TableRow key={i} hover>
                      <TableCell sx={{...textStyle,lineHeight:{md:"2.2rem",xs:"1.2rem",whiteSpace: "normal",}}}>{gate.sta_name}<ReadingTime datetime={gate.datetime} /></TableCell>
                      <TableCell sx={{...textStyle,lineHeight:{md:"2.2rem",xs:"1.2rem"}}}>{gate.sta_code}</TableCell>
                      <TableCell sx={{...textStyle,lineHeight:{md:"2.2rem",xs:"1.2rem"}}} align="center">{numberFormat(gate.wl_upper, 2)}</TableCell>
                      <TableCell sx={{...textStyle,lineHeight:{md:"2.2rem",xs:"1.2rem"}}} align="center">{numberFormat(gate.wl_lower, 2)}</TableCell>
                      <TableCell sx={{...textStyle,lineHeight:{md:"2.2rem",xs:"1.2rem"}}} align="center">{numberFormat(gate.discharge, 2)}</TableCell>
                      <TableCell sx={{...textStyle,lineHeight:{md:"2.2rem",xs:"1.2rem"}}} align="center">{numberFormat(gate.rain_mm, 2)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>
    </Box>
  );
};

export default GateCard;
