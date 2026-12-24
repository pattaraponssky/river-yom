"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Papa from "papaparse";
import { Box, Button, MenuItem, Select, Typography, useTheme } from "@mui/material";
import { ArrowBack, ArrowForward } from "@mui/icons-material";
import { ForecastPlotSkeleton, ForecastSkeleton } from './ForecastSkeleton';
import { Path_URL, formatThaiDateTime, formatThaiDay } from "@/lib/utility";
import { titleStyle } from "@/theme/style";
import { overviewMenu, overviewPill } from "../../waterOverview";
import dynamic from "next/dynamic";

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
  WaterLevel?: number | null;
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
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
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

            const minKM = Math.min(...parsed.map((d) => d.KM));
            const maxKM = Math.max(...parsed.map((d) => d.KM));

            const reversed = parsed.map((d) => ({
              ...d,
              KM: maxKM - (d.KM - minKM),
            }));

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

  useEffect(() => {
    if (!selectedDate || !selectedTime || waterData.length === 0 || profileData.length === 0)
      return;

    const fullTime = `${selectedDate} ${selectedTime}`;
    const filtered = waterData.filter((d) => d.Date === fullTime);

    if (filtered.length === 0) return;

    const reversedFiltered = [...filtered].reverse();

    const maxKM = Math.max(...profileData.map((d) => d.KM));
    const minKM = Math.min(...profileData.map((d) => d.KM));

    setProfileData((prev) =>
      prev.map((d) => {
        const normalized = (d.KM - minKM) / (maxKM - minKM);
        const index = Math.round((1 - normalized) * (reversedFiltered.length - 1));

        // ดึงระดับน้ำเดิม
        const originalLevel = reversedFiltered[index]?.WaterLevel ?? null;

        const adjustedLevel = originalLevel !== null ? originalLevel : null;

        return { ...d, WaterLevel: adjustedLevel };
      })
    );
  }, [selectedDate, selectedTime, waterData, profileData.length]);

  // unique days & times
  const dates = useMemo(() => {
    return [...new Set(waterData.map((d) => d.Date?.split(" ")[0]).filter(Boolean))].sort();
  }, [waterData]);

  const uniqueTimes = useMemo(() => {
    if (!selectedDate) return [];
    return [
      ...new Set(
        waterData
          .filter((d) => d.Date?.startsWith(selectedDate))
          .map((d) => d.Date?.split(" ")[1] ?? "")
      ),
    ].sort();
  }, [waterData, selectedDate]);

  // ตั้งค่าเริ่มต้น
  useEffect(() => {
    if (waterData.length > 0 && !selectedDate) {
      const first = [...new Set(waterData.map((d) => d.Date))].sort()[0];
      if (first) {
        const [datePart, timePart] = first.split(" ");
        setSelectedDate(datePart);
        setSelectedTime(timePart);
      }
    }
  }, [waterData, selectedDate]);

  useEffect(() => {
    if (
      selectedDate &&
      uniqueTimes.length > 0 &&
      (!selectedTime || !uniqueTimes.includes(selectedTime))
    ) {
      setSelectedTime(uniqueTimes[0]);
    }
  }, [selectedDate, uniqueTimes, selectedTime]);

  useEffect(() => {
      if (!isPlaying) {
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
        return;
      }

      intervalRef.current = setInterval(() => {
        setSelectedTime((prevTime) => {
          if (!prevTime || !selectedDate) {
            setIsPlaying(false);
            return null;
          }

          const times = uniqueTimes;
          const timeIdx = times.indexOf(prevTime);

          if (timeIdx < times.length - 1) {
            // ยังมีเวลาในวันนี้
            return times[timeIdx + 1];
          }

          // หมดเวลาในวันนี้ → ขยับไปวันถัดไป
          const dateIdx = dates.indexOf(selectedDate);
          if (dateIdx < dates.length - 1) {
            const nextDate = dates[dateIdx + 1];
            if (!nextDate) {
              setIsPlaying(false);
              return null;
            }

            const nextTimes = [
              ...new Set(
                waterData
                  .filter((d) => d.Date?.startsWith(nextDate))
                  .map((d) => d.Date?.split(" ")[1] ?? "")
              ),
            ].sort();

            if (nextTimes.length > 0) {
              setSelectedDate(nextDate); // อัปเดตวันที่ที่นี่ (จะ trigger useEffect อื่น ๆ)
              return nextTimes[0];
            }
          }

          // ถึงข้อมูลสุดท้าย → หยุดเล่น
          setIsPlaying(false);
          return prevTime; // คงเวลาเดิมไว้
        });
      }, 400);

      return () => {
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
      };
    }, [isPlaying, selectedDate, uniqueTimes, dates, waterData]);

    const handlePlay = () => {
      setIsPlaying((prev) => !prev);
    };

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  // useEffect(() => {
  //   if (!selectedDate || !selectedTime || waterData.length === 0 || profileData.length === 0) return;

  //   const fullTime = `${selectedDate} ${selectedTime}`;
  //   const filtered = waterData.filter((d) => d.Date === fullTime);

  //   if (filtered.length === 0) return;

  //   const reversedFiltered = [...filtered].reverse(); // เหมือนโค้ดเก่า

  //   const maxKM = Math.max(...profileData.map((d) => d.KM));
  //   const minKM = Math.min(...profileData.map((d) => d.KM));

  //   setProfileData((prev) =>
  //     prev.map((d) => {
  //       const normalized = (d.KM - minKM) / (maxKM - minKM);
  //       const index = Math.round((1 - normalized) * (reversedFiltered.length - 1));
  //       const level = reversedFiltered[index]?.WaterLevel ?? null;
  //       return { ...d, WaterLevel: level };
  //     })
  //   );
  // }, [selectedDate, selectedTime, waterData, profileData.length]);

  useEffect(() => {
    if (!selectedDate || !selectedTime || waterData.length === 0 || profileData.length === 0)
      return;

    const fullTime = `${selectedDate} ${selectedTime}`;
    const filtered = waterData.filter((d) => d.Date === fullTime);

    if (filtered.length === 0) return;

    const reversedFiltered = [...filtered].reverse();

    const maxKM = Math.max(...profileData.map((d) => d.KM));
    const minKM = Math.min(...profileData.map((d) => d.KM));

    setProfileData((prev) =>
      prev.map((d) => {
        const normalized = (d.KM - minKM) / (maxKM - minKM);
        const index = Math.round((1 - normalized) * (reversedFiltered.length - 1));

        // ดึงระดับน้ำเดิม
        const originalLevel = reversedFiltered[index]?.WaterLevel ?? null;

        // เพิ่ม +50 ให้ทุกค่า (ถ้า null ก็ยังคง null)
        const adjustedLevel = originalLevel !== null ? originalLevel : null;

        return { ...d, WaterLevel: adjustedLevel };
      })
    );
  }, [selectedDate, selectedTime, waterData, profileData.length]);

  const bgColor = isDark ? "#1e2533" : "#ffffff"; // พื้นหลังกราฟ
  const textColor = isDark ? "#e2e8f0" : "#334155"; // ตัวอักษรหลัก
  const gridColor = isDark ? "#334155" : "#e2e8f0"; // เส้น grid

  const chartOptions = {
    chart: {
      type: "line" as "line",
      toolbar: { show: false },
      background: bgColor,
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
  };
  const series = useMemo(() => {
    if (profileData.length === 0) return [];

    return [
      {
        name: "ระดับน้ำพยากรณ์ (ม.รทก.)",
        data: profileData.map((d) => d.WaterLevel ?? null),
        type: "area",
      },
      { name: "Ground", data: profileData.map((d) => d.Ground), type: "area" },
      { name: "Left Bank", data: profileData.map((d) => d.LOB) },
      { name: "Right Bank", data: profileData.map((d) => d.ROB) },
    ];
  }, [profileData]);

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
        <Select value={selectedDate ?? ""} onChange={event => setSelectedDate(event.target.value)}
          size="small" inputProps={{ "aria-label": "วันที่รูปตัดตามยาว" }}
          sx={{ ...overviewPill, px: 0, minWidth: 0, flex: { xs: "1 1 155px", sm: "0 1 auto" } }}>
          {dates.map(day => <MenuItem key={day} value={day}>{formatThaiDay(day ?? "")}</MenuItem>)}
        </Select>
        <Select value={selectedTime ?? ""} onChange={event => setSelectedTime(event.target.value)}
          disabled={!selectedDate} size="small" inputProps={{ "aria-label": "เวลารูปตัดตามยาว" }}
          sx={{ ...overviewPill, px: 0, flex: { xs: "1 1 86px", sm: "0 1 auto" } }}>
          {uniqueTimes.map(time => <MenuItem key={time} value={time}>{time}</MenuItem>)}
        </Select>
        <Box sx={overviewMenu}>
          <Button variant="outlined" size="small" startIcon={<ArrowBack />} sx={overviewPill}
            disabled={!selectedDate || dates.indexOf(selectedDate) <= 0}
            onClick={() => setSelectedDate(dates[dates.indexOf(selectedDate ?? "") - 1] ?? null)}>ก่อนหน้า</Button>
          <Button variant={isPlaying ? "contained" : "outlined"} size="small" onClick={handlePlay}
            sx={isPlaying ? { ...overviewPill, color: "primary.contrastText", bgcolor: "primary.main" } : overviewPill}>
            {isPlaying ? "หยุด" : "เล่น"}
          </Button>
          <Button variant="outlined" size="small" endIcon={<ArrowForward />} sx={overviewPill}
            disabled={!selectedDate || dates.indexOf(selectedDate) >= dates.length - 1}
            onClick={() => setSelectedDate(dates[dates.indexOf(selectedDate ?? "") + 1] ?? null)}>ถัดไป</Button>
        </Box>
      </Box>

      <Box sx={{ width: "100%", height: chartHeight }}>
        {profileData.length > 0 && selectedDate && selectedTime ? (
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
