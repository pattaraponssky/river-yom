"use client";

import React, { useState, useEffect, useMemo } from "react";
import Papa from "papaparse";
import { Box, Button, MenuItem, Select, Typography, useTheme } from "@mui/material";
import { ArrowBack, ArrowForward } from "@mui/icons-material";
import { ForecastPlotSkeleton, ForecastSkeleton } from './ForecastSkeleton';
import { Path_URL, formatThaiDateTime, formatThaiDay } from "@/lib/utility";
import { titleStyle } from "@/theme/style";
import { overviewMenu, overviewPill } from "../../waterOverview";
import dynamic from "next/dynamic";
import { useForecastPlayback } from "./useForecastPlayback";

interface waterData {
  CrossSection: number;
  Date: string | null;
  WaterLevel: number;
}

interface ProfilePoint {
  Ground: number;
  LOB: number;
  ROB: number;
  KM: number;
}

interface Props {
  waterData: waterData[];
  chartHeight?: number;
}

const ApexChart = dynamic(() => import("react-apexcharts"), {
  ssr: false,
  loading: () => <ForecastPlotSkeleton height={500} />,
});

const LongProfileChart: React.FC<Props> = ({ waterData, chartHeight = 500 }) => {
  const { palette } = useTheme();
  const isDark = palette.mode === "dark";
  const forecastColor = "#007bff";
  const [profileData, setProfileData] = useState<ProfilePoint[]>([]);
  const [loading, setLoading] = useState(true);

  // โหลด longProfile.csv
  useEffect(() => {
    fetch(`${Path_URL}/data/longProfile.csv`)
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load longProfile.csv");
        return res.text();
      })
      .then((csvText) => {
        Papa.parse(csvText, {
          header: false,
          skipEmptyLines: true,
          complete: (result) => {
            const raw = result.data.slice(1) as string[][];
            const parsed = raw
              .map((row) => {
                const km = parseFloat(row[3]);
                if (isNaN(km)) return null;
                return {
                  Ground: parseFloat(row[0]) || 0,
                  LOB: parseFloat(row[1]) || 0,
                  ROB: parseFloat(row[2]) || 0,
                  KM: km,
                };
              })
              .filter((d): d is ProfilePoint => d !== null);

            if (parsed.length === 0) {
              console.warn("No valid data in longProfile.csv");
              setLoading(false);
              return;
            }

            setProfileData(parsed);

            setLoading(false);
          },
        });
      })
      .catch((err) => {
        console.error("Load profile CSV error:", err);
        setLoading(false);
      });
  }, []);

  const waterByTime = useMemo(() => {
    const result = new Map<string, number[]>();
    for (const { Date: date, WaterLevel } of waterData) {
      if (!date) continue;
      const timestamp = date.replace(' ', 'T');
      const levels = result.get(timestamp);
      if (levels) levels.push(WaterLevel);
      else result.set(timestamp, [WaterLevel]);
    }
    return result;
  }, [waterData]);

  const timestamps = useMemo(() => [...waterByTime.keys()].sort(), [waterByTime]);
  const { selectedTime: timestamp, date: selectedDate, time: selectedTime, dates, times: uniqueTimes,
    isPlaying, togglePlayback, selectDate, selectTime } = useForecastPlayback(timestamps);
  const waterAtTime = waterByTime.get(timestamp);

  const waterLevels = useMemo(() => {
    if (!waterAtTime?.length || !profileData.length) return [];
    const reversed = [...waterAtTime].reverse();
    const minKM = Math.min(...profileData.map(point => point.KM));
    const span = Math.max(...profileData.map(point => point.KM)) - minKM || 1;
    return profileData.map(point => reversed[Math.round((1 - (point.KM - minKM) / span) * (reversed.length - 1))] ?? null);
  }, [profileData, waterAtTime]);

  const verticalRange = useMemo(() => {
    let min = 0;
    let max = 0;
    for (const { Ground, LOB, ROB } of profileData) {
      min = Math.min(min, Ground, LOB, ROB);
      max = Math.max(max, Ground, LOB, ROB);
    }
    for (const { WaterLevel } of waterData) {
      min = Math.min(min, WaterLevel);
      max = Math.max(max, WaterLevel);
    }
    return { min: Math.floor(min - 1), max: Math.ceil(max + 1) };
  }, [profileData, waterData]);

  const textColor = isDark ? "#e2e8f0" : "#334155"; // ตัวอักษรหลัก
  const gridColor = isDark ? "#334155" : "#e2e8f0"; // เส้น grid

  const chartOptions = useMemo(() => ({
    chart: {
      type: "line" as const,
      animations: { enabled: false },
      toolbar: { show: false },
      background: "transparent",
      fontFamily: "Prompt",
      foreColor: textColor,
      zoom: {
        enabled: true, // ปิดการซูม
      },
    },
    xaxis: {
      type: "numeric" as "numeric",
      categories: profileData.map((d) => d.KM),
      title: { text: "ระยะทาง (กม.) จาก Y.4", style: { color: textColor } },
      labels: { style: { colors: textColor } },
      axisBorder: { show: false },
      axisTicks: { color: gridColor },
    },
    yaxis: {
      ...verticalRange,
      labels: {
        formatter: function (val: any) {
          return val.toLocaleString(); // แสดงค่าจริง
        },
        style: {
          fontSize: "1.6vh",
        },
      },
      title: {
        text: "ระดับ (ม.รทก.)",
        style: {
          fontSize: "1.6vh",
        },
      },
    },
    tooltip: {
      theme: isDark ? "dark" : "light",
      enabled: true,
      shared: true,
      y: {
        formatter: function (val: number) {
          return val.toLocaleString() + " ม.รทก.";
        },
      },
      x: {
        formatter: function (val: number) {
          let province = "";

          if (val >= 1 && val <= 60) {
            province = "จ.สุโขทัย";
          } else if (val > 60 && val <= 120) {
            province = "จ.พิษณุโลก";
          } else if (val > 120 && val <= 180) {
            province = "จ.พิจิตร";
          } else {
            province = "นอกเขตที่กำหนด";
          }
          return `ระยะทางจาก Y.4 : ${val} กม. (${province})`;
        },
      },
    },
    legend: {
      labels: { colors: textColor },
    },
    annotations: {
      xaxis: [
        {
          x: 0, // ตำแหน่งในแกน X ที่ต้องการเริ่มพื้นที่
          x2: 60, // ตำแหน่งในแกน X ที่ต้องการสิ้นสุดพื้นที่
          borderColor: "#FF0000", // สีของเส้นขอบ
          fillColor: "#FF0000", // สีพื้นหลังของพื้นที่
          opacity: 0.1, // ความโปร่งใส
          zIndex: -1,
          label: {
            // text: "พื้นที่ที่ต้องการไฮไลต์",
            style: {
              color: "#ffffff",
              background: "#FF0000",
              fontSize: "12px",
            },
          },
        },
        {
          x: 60, // ตำแหน่งในแกน X ที่ต้องการเริ่มพื้นที่
          x2: 120, // ตำแหน่งในแกน X ที่ต้องการสิ้นสุดพื้นที่
          borderColor: "#ff4343", // สีของเส้นขอบ
          fillColor: "#ff4343",
          opacity: 0.1, // ความโปร่งใส
          zIndex: -1,
          label: {
            // text: "พื้นที่ที่ต้องการไฮไลต์",
            style: {
              color: "#ffffff",
              background: "#FF0000",
              fontSize: "12px",
            },
          },
        },
        {
          x: 120, // ตำแหน่งในแกน X ที่ต้องการเริ่มพื้นที่
          x2: 150, // ตำแหน่งในแกน X ที่ต้องการสิ้นสุดพื้นที่
          borderColor: "#FF0000", // สีของเส้นขอบ
          fillColor: "#FF0000",
          opacity: 0.1, // ความโปร่งใส
          zIndex: -1,
          label: {
            // text: "พื้นที่ที่ต้องการไฮไลต์",
            style: {
              color: "#ffffff",
              background: "#FF0000",
              fontSize: "12px",
            },
          },
        },
        {
          x: 62, // ตำแหน่ง x
          borderColor: "#000",
          borderWidth: 0,
          label: {
            offsetY: 36,
            offsetX: 15,
            borderColor: "#66B2FF",
            position: "center", // ✅ ทำให้ข้อความชิดด้านล่าง
            style: {
              fontSize: "17px",
              color: "#fff",
              background: "#66B2FF",
            },
            text: "ปตร.คลองปลากด",
          },
        },
        {
          x: 66,
          borderColor: "#000",
          borderWidth: 0,
          label: {
            position: "center", // ✅ ทำให้ข้อความชิดด้านล่าง
            offsetY: 50,
            offsetX: 15,
            style: {
              fontSize: "18px",
              color: "#fff",
              background: "#66B2FF",
            },
            text: "ปตร.วังสะตือ",
          },
        },
        {
          x: 92,
          borderColor: "#000",
          borderWidth: 0,
          label: {
            position: "center", // ✅ ทำให้ข้อความชิดด้านล่าง
            offsetY: 70,
            style: {
              fontSize: "16px",
              color: "#fff",
              background: "#66B2FF",
            },
            text: "ปตร.ท่านางงาม",
          },
        },
        ///////////////////// Station Point /////////////////////////
        {
          x: 1, // วันที่สำหรับแสดงจุด annotation
          y: 8, // ค่าของ Y สำหรับแสดงจุด annotation
          borderColor: "#FF0033",
          borderWidth: 1,
          label: {
            show: true,
            offsetY: 120,
            offsetX: 0,
            style: {
              fontSize: "1rem",
              color: "#fff",
              background: "#FF0033",
            },
            text: "Y.4", // ข้อความสำหรับจุด annotation
          },
        },
        {
          x: 47, // วันที่สำหรับแสดงจุด annotation
          y: 7, // ค่าของ Y สำหรับแสดงจุด annotation
          borderColor: "#FF0033",
          borderWidth: 1,
          label: {
            show: true,
            offsetY: 120,
            offsetX: 0,
            style: {
              fontSize: "1rem",
              color: "#fff",
              background: "#FF0033",
            },
            text: "Y.15", // ข้อความสำหรับจุด annotation
          },
        },
        {
          x: 87, // วันที่สำหรับแสดงจุด annotation
          y: 8, // ค่าของ Y สำหรับแสดงจุด annotation
          borderColor: "#FF0033",
          borderWidth: 1,
          label: {
            show: true,
            offsetY: 120,
            offsetX: 0,
            style: {
              fontSize: "1rem",
              color: "#fff",
              background: "#FF0033",
            },
            text: "Y.50", // ข้อความสำหรับจุด annotation
          },
        },
        {
          x: 93, // วันที่สำหรับแสดงจุด annotation
          y: -15, // ค่าของ Y สำหรับแสดงจุด annotation
          borderColor: "#FF0033",
          borderWidth: 1,
          label: {
            show: true,
            offsetY: 75,
            offsetX: 10,
            style: {
              fontSize: "1rem",
              color: "#fff",
              background: "#FF0033",
            },
            text: "Y.16", // ข้อความสำหรับจุด annotation
          },
        },
        {
          x: 95, // วันที่สำหรับแสดงจุด annotation
          y: 15, // ค่าของ Y สำหรับแสดงจุด annotation
          borderColor: "#FF0033",
          borderWidth: 1,
          label: {
            show: true,
            offsetY: 55,
            offsetX: 30,
            style: {
              fontSize: "1rem",
              color: "#fff",
              background: "#FF0033",
            },
            text: "Y.64", // ข้อความสำหรับจุด annotation
          },
        },
        {
          x: 120, // วันที่สำหรับแสดงจุด annotation
          y: 15, // ค่าของ Y สำหรับแสดงจุด annotation
          borderColor: "#FF0033",
          borderWidth: 1,
          label: {
            show: true,
            offsetY: 55,
            offsetX: 0,
            style: {
              fontSize: "1rem",
              color: "#fff",
              background: "#FF0033",
            },
            text: "Y.51", // ข้อความสำหรับจุด annotation
          },
        },
        {
          x: 141, // วันที่สำหรับแสดงจุด annotation
          y: 15, // ค่าของ Y สำหรับแสดงจุด annotation
          borderColor: "#FF0033",
          borderWidth: 1,
          label: {
            show: true,
            offsetY: 55,
            offsetX: 0,
            style: {
              fontSize: "1rem",
              color: "#fff",
              background: "#FF0033",
            },
            text: "Y.17", // ข้อความสำหรับจุด annotation
          },
        },
      ],
      points: [
        // นำมาไว้ใน annotations
        {
          x: 30, // ตำแหน่งในแกน X
          y: 50, // ค่าของ Y
          marker: {
            size: 0, // ทำให้จุดใหญ่ขึ้นเพื่อมองเห็นง่าย
          },
          label: {
            show: true,
            style: {
              fontSize: "1rem",
              fontWeight: "bold", // ทำให้ตัวหนา
              color: "#000",
            },
            text: "จ.สุโขทัย", // ข้อความที่ต้องการแสดง
          },
        },
        {
          x: 90, // ตำแหน่งในแกน X
          y: 45, // ค่าของ Y
          marker: {
            size: 0, // ทำให้จุดใหญ่ขึ้นเพื่อมองเห็นง่าย
          },
          label: {
            show: true,
            style: {
              fontSize: "1rem",
              fontWeight: "bold", // ทำให้ตัวหนา
              color: "#000",
            },
            text: "จ.พิษณุโลก", // ข้อความที่ต้องการแสดง
          },
        },
        {
          x: 130, // ตำแหน่งในแกน X
          y: 45, // ค่าของ Y
          marker: {
            size: 0, // ทำให้จุดใหญ่ขึ้นเพื่อมองเห็นง่าย
          },
          label: {
            show: true,
            style: {
              fontSize: "1rem",
              fontWeight: "bold", // ทำให้ตัวหนา
              color: "#000",
            },
            text: "จ.พิจิตร", // ข้อความที่ต้องการแสดง
          },
        },
        {
          x: 15, // ตำแหน่งในแกน X
          y: 25, // ค่าของ Y
          marker: { size: 0 }, // ซ่อน marker
          label: {
            show: true,
            style: {
              color: "#007bff",
              fontSize: "1rem",
              fontWeight: "bold",
            },
            text: "→→→ ทิศทางน้ำไหล →→→", // ใช้ลูกศร →
            offsetY: -20, // ขยับขึ้น
            offsetX: 10,
          },
        },
      ],
    },
    stroke: {
      width: [2, 2, 2, 2],
      curve: "smooth" as "smooth",
      dashArray: [7, 0, 0, 0],
    },
    colors: [forecastColor, "#744111", "orange", "green"],
    fill: {
      gradient: {
        shade: "light",
        type: "vertical",
        shadeIntensity: 1,
        opacityFrom: 1,
        opacityTo: 1,
        stops: [0, 100],
        colorStops: [
          [
            { offset: 0, color: forecastColor, opacity: 0.24 }, // สีดำด้านบน
            { offset: 100, color: forecastColor, opacity: 0.24 }, // สีเทาด้านล่าง
          ],
          [
            { offset: 0, color: "#925a25", opacity: 1 }, // สีดำด้านบน
            { offset: 100, color: "#744111", opacity: 1 }, // สีเทาด้านล่าง
          ],
        ],
      },
    },
  }), [textColor, gridColor, isDark, profileData, verticalRange, forecastColor]);
  const series = useMemo(() => {
    if (profileData.length === 0) return [];

    return [
      {
        name: "ระดับน้ำพยากรณ์ (ม.รทก.)",
        data: waterLevels,
        type: "area",
      },
      { name: "Ground", data: profileData.map((d) => d.Ground), type: "area" },
      { name: "Left Bank", data: profileData.map((d) => d.LOB) },
      { name: "Right Bank", data: profileData.map((d) => d.ROB) },
    ];
  }, [profileData, waterLevels]);

  if (loading) return <ForecastSkeleton section="profile" />;

  return (
    <Box>
      <Typography gutterBottom sx={{ ...titleStyle, fontWeight: "bold" }}>
        รูปตัดตามยาวแม่น้ำยมฝั่งขวา (Y.15 - Y.17)
      </Typography>

      <Typography
        variant="subtitle1"
        sx={{
          textAlign: "center",
          fontFamily: "Prompt",
          color: "text.secondary",
          mb: 2,
          fontSize: { xs: "0.95rem", sm: "1.1rem" },
        }}
      >
        ณ เวลา{" "}
        {formatThaiDateTime(
          selectedDate && selectedTime ? `${selectedDate} ${selectedTime}` : null
        )}
      </Typography>

      <Box sx={{ ...overviewMenu, mb: 2, alignItems: "center" }}>
        <Select value={selectedDate ?? ""} onChange={event => selectDate(event.target.value)}
          size="small" inputProps={{ "aria-label": "วันที่รูปตัดตามยาว" }}
          sx={{ ...overviewPill, px: 0, minWidth: 0, flex: { xs: "1 1 155px", sm: "0 1 auto" } }}>
          {dates.map(day => <MenuItem key={day} value={day}>{formatThaiDay(day ?? "")}</MenuItem>)}
        </Select>
        <Select value={selectedTime ?? ""} onChange={event => selectTime(`${selectedDate}T${event.target.value}`)}
          disabled={!selectedDate} size="small" inputProps={{ "aria-label": "เวลารูปตัดตามยาว" }}
          sx={{ ...overviewPill, px: 0, flex: { xs: "1 1 86px", sm: "0 1 auto" } }}>
          {uniqueTimes.map(time => <MenuItem key={time} value={time}>{time}</MenuItem>)}
        </Select>
        <Box sx={overviewMenu}>
          <Button variant="outlined" size="small" startIcon={<ArrowBack />} sx={overviewPill}
            disabled={!selectedDate || dates.indexOf(selectedDate) <= 0}
            onClick={() => selectDate(dates[dates.indexOf(selectedDate) - 1])}>ก่อนหน้า</Button>
          <Button variant="contained" color="success" size="small" onClick={togglePlayback}
            disabled={timestamps.length < 2} sx={{ borderRadius: 999, minHeight: 40, fontWeight: 600 }}>
            {isPlaying ? "หยุด" : "เล่น"}
          </Button>
          <Button variant="outlined" size="small" endIcon={<ArrowForward />} sx={overviewPill}
            disabled={!selectedDate || dates.indexOf(selectedDate) >= dates.length - 1}
            onClick={() => selectDate(dates[dates.indexOf(selectedDate) + 1])}>ถัดไป</Button>
        </Box>
      </Box>

      <Box sx={{ width: "100%", height: chartHeight }}>
        {profileData.length > 0 && waterLevels.length > 0 ? (
          <ApexChart options={chartOptions} series={series} type="line" height="100%" />
        ) : (
          <Box
            sx={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}
          >
            <Typography>ไม่มีข้อมูลในช่วงเวลานี้</Typography>
          </Box>
        )}
      </Box>
    </Box>
  );
};

export default LongProfileChart;
