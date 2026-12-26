import { FLOW_WARN_LEVELS, getWarnLevel } from "@/lib/warnLevels";
import MobileStationReadings, { ReadingTime, dailyWaterStatus, WaterStatusBadge } from "./MobileStationReadings";
import DashboardTableStatus from "./DashboardTableStatus";
import { Skeleton } from "@mui/material";
import React, { useEffect, useState } from "react";
import { API_URL, Path_URL } from '../../lib/utility';
import { textStyle } from '../../theme/style';
import { alpha, CardHeader, IconButton, Tooltip, useTheme } from '@mui/material';
import SourceIcon from '@mui/icons-material/Source';
import {
  Avatar,
  Box,
  Card,
  CardContent,
  Divider,
  Grid,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";

interface FlowData {
  sta_code: string;
  sta_name: string;
  province: string;
  datetime?: string | null;
  wl: number;
  discharge: number;
}

type FlowApiRow = Omit<FlowData, "wl" | "discharge"> &
  Record<"wl" | "discharge", number | string | null>;

const allowedStationCodes = ["Y.4", "Y.15", "Y.16", "Y.17", "Y.50", "Y.64"];

const FlowCard: React.FC<{ flowStationsOverWl: number | null; summaryLoading: boolean }> = ({ flowStationsOverWl, summaryLoading }) => {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [data, setData] = useState<FlowData[]>([]);
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const primary = theme.palette.primary.main;
  const secondary = theme.palette.secondary.main;

  const cardColor = isDark
    ? `linear-gradient(135deg, ${theme.palette.background.paper}88, ${theme.palette.background.paper}cc)` // โปร่งแสงเข้ม
    : "#E3F2FD"; // ใช้ gradient เดิมใน light


  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_URL}/api/daily/flow`, { signal: controller.signal })
      .then(res => {
        if (!res.ok) throw new Error(`daily/flow failed: ${res.status}`);
        return res.json();
      })
      .then(flowJson => {
        if (controller.signal.aborted) return;
        const fetchedData = flowJson.data
        .filter((d: FlowApiRow) => allowedStationCodes.includes(d.sta_code))
        .map((d: FlowApiRow) => ({
          sta_code: d.sta_code,
          sta_name: d.sta_name,
          province: d.province,
          datetime: d.datetime,
          wl: parseFloat(String(d.wl ?? "")),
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


  const stations = data.map(flow => ({
    ...flow,
    threshold: getWarnLevel(FLOW_WARN_LEVELS, flow.sta_code),
    waterStatus: dailyWaterStatus(FLOW_WARN_LEVELS, flow.sta_code, flow.wl),
  }))
    .sort((a, b) => (b.waterStatus?.priority ?? -1) - (a.waterStatus?.priority ?? -1));

  return (
    <Box sx={{ mx: "auto", mb: { xs: 1.5, sm: 2 } }}>
      <Card sx={{ borderRadius: { xs: 2, sm: 3 }, boxShadow: 2 }}>
         <CardHeader
            disableTypography
            sx={{ px: { xs: 1.5, sm: 2 }, py: { xs: 1.25, sm: 2 }, "& .MuiCardHeader-avatar": { mr: { xs: 1.25, sm: 2 } } }}
            avatar={
              <Avatar
                src={`${Path_URL}/images/icons/flow_station_icon.png`}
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
                สถานีวัดน้ำท่า 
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
            <Grid container spacing={1} alignItems="center">
              <Grid size={{ xs: 6 }}>
                <Typography sx={textStyle}>สถานีวัดระดับน้ำทั้งหมด</Typography>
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
                  {data.length}
                </Typography>
              </Grid>
              <Grid size={{ xs: 3 }} textAlign="right">
                <Typography sx={textStyle} color="gray">สถานี</Typography>
              </Grid>

              <Grid size={{ xs: 6 }}>
                <Typography sx={textStyle}>ปริมาณน้ำล้นตลิ่ง</Typography>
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
                  {summaryLoading ? <Skeleton width={40} sx={{ mx: "auto" }} /> : flowStationsOverWl ?? "—"}
                </Typography>
              </Grid>
              <Grid size={{ xs: 3 }} textAlign="right">
                <Typography sx={textStyle} color="gray">สถานี</Typography>
              </Grid>
            </Grid>
          </Paper>

          <MobileStationReadings label="ข้อมูลสถานีวัดน้ำท่า" status={status} stations={stations.map(flow => ({
            code: flow.sta_code,
            name: flow.sta_name,
            province: flow.province,
            datetime: flow.datetime,
            waterStatus: flow.waterStatus,
            metrics: [
              { label: 'ระดับน้ำ', value: Number.isFinite(flow.wl) ? numberFormat(flow.wl) : null, unit: 'ม.รทก.' },
              { label: 'อัตราการไหล', value: Number.isFinite(flow.discharge) ? numberFormat(flow.discharge) : null, unit: 'ลบ.ม./วินาที' },
            ],
            details: flow.threshold && [
              { label: 'เกณฑ์เฝ้าระวัง', value: numberFormat(flow.threshold.watch), unit: 'ม.รทก.' },
              { label: 'เกณฑ์เตือนภัย', value: numberFormat(flow.threshold.alert), unit: 'ม.รทก.' },
              { label: 'เกณฑ์วิกฤต', value: numberFormat(flow.threshold.crisis), unit: 'ม.รทก.' },
            ],
          }))} />

          {/* Table */}
      
           <Card variant="outlined" sx={{ display: { xs: "none", md: "block" }, borderRadius: 2, overflow: "auto" }}>
            <Table size="small" sx={{ minWidth: { xs: 520, md: "100%" } }}>
              <TableHead>
                <TableRow
                    sx={{
                      background: `linear-gradient(90deg, ${primary}, #01579B)`,
                    }}
                  >
                  <TableCell align="center" sx={{ color: "white", ...textStyle, fontWeight: "bold" }}>
                    สถานี
                  </TableCell>
                  
                  <TableCell align="center" sx={{ color: "white", ...textStyle, fontWeight: "bold" }}>
                    ตำแหน่ง
                  </TableCell>
                  <TableCell align="center" sx={{ color: "white", ...textStyle, fontWeight: "bold" }}>
                    จังหวัด
                  </TableCell>
                  <TableCell align="center" sx={{ color: "white", ...textStyle, fontWeight: "bold",whiteSpace: "nowrap", }}>
                    ระดับน้ำ
                    <br />
                    <Typography
                      sx={{
                        color: "white",
                        fontSize: "0.8rem",
                        fontWeight: "bold",
                        fontFamily: "Prompt",
                      }}
                    >
                      (ม.รทก.)
                    </Typography>
                  </TableCell>
                    <TableCell align="center" sx={{ color: "white", ...textStyle, fontWeight: "bold",whiteSpace: "nowrap", }}>
                    อัตราการไหล
                    <br />
                    <Typography
                      sx={{
                        color: "white",
                        fontSize: "0.8rem",
                        fontWeight: "bold",
                        fontFamily: "Prompt",
                      }}
                    >
                      (ลบ.ม./วินาที)
                    </Typography>
                  </TableCell>
                </TableRow>
              </TableHead>

              <TableBody aria-busy={status === "loading"}>
                <DashboardTableStatus columns={5} loading={status === "loading"} error={status === "error"} empty={data.length === 0} />
                {stations.map(flow => (
                  <TableRow key={flow.sta_code} hover>
                    <TableCell sx={{ textAlign: "center", ...textStyle, lineHeight:{md:"1.94rem",xs:"1.2rem"} }}>{flow.sta_code}</TableCell>
                    <TableCell sx={{ textAlign: "center", ...textStyle, lineHeight:{md:"1.94rem",xs:"1.2rem"} ,whiteSpace: "normal",}}>{flow.sta_name}<ReadingTime datetime={flow.datetime} /></TableCell>
                    <TableCell sx={{ textAlign: "center", ...textStyle, lineHeight:{md:"1.94rem",xs:"1.2rem"} ,whiteSpace: "normal",}}>{flow.province}</TableCell>
                    <TableCell sx={{ textAlign: "center", ...textStyle, lineHeight:{md:"1.94rem",xs:"1.2rem"} ,}}>
                      {numberFormat(flow.wl, 2)}
                      <Box sx={{ mt: 0.25 }}><WaterStatusBadge status={flow.waterStatus} /></Box>
                    </TableCell>
                       <TableCell sx={{ textAlign: "center", ...textStyle, lineHeight:{md:"1.94rem",xs:"1.2rem"} ,}}>
                      {numberFormat(flow.discharge, 2)}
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

export default FlowCard;
