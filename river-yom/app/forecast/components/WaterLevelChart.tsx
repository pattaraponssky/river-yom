'use client';

import React, { useState, useEffect, useMemo } from "react";
import Papa from "papaparse";
import {
  Select,
  MenuItem,
  Typography,
  Box,
  Button,
  useTheme,
} from "@mui/material";
import { ArrowBack, ArrowForward } from "@mui/icons-material";
import { ForecastPlotSkeleton, ForecastSkeleton } from './ForecastSkeleton';
import { Path_URL, formatThaiDay } from "@/lib/utility";
import { titleStyle } from "@/theme/style";
import { overviewMenu, overviewPill } from "../../waterOverview";
import dynamic from "next/dynamic";
import { FLOW_WARN_LEVELS, TELE_WARN_LEVELS, getWarnLevel } from '../../../lib/warnLevels';
import { STATION_MAPPING } from '@/components/hooks/useRasData';

const ApexChart = dynamic(() => import('react-apexcharts'), { ssr: false, loading: () => <ForecastPlotSkeleton /> });

interface WaterLevelData {
  time: string;
  station: string;
  elevation: number;
}

// รวมเกณฑ์เตือนภัยจากทุกแหล่งที่อาจมีรหัสสถานีของ STATION_MAPPING อยู่
const COMBINED_WARN_LEVELS = {
  ...TELE_WARN_LEVELS,
  ...FLOW_WARN_LEVELS,
};

interface Props {
  data: WaterLevelData[];
  chartHeight?: number;
}

const WaterLevelChart: React.FC<Props> = ({ data, chartHeight = 550 }) => {
  const { palette } = useTheme();
  const levelColor = "#007bff";
  const [secondData, setSecondData] = useState<WaterLevelData[]>([]);
  const [selectedStation, setSelectedStation] = useState<string>("YR.03");
  const [shiftValue, setShiftValue] = useState<number>(0);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [isPlaying, setIsPlaying] = useState(false);

  // ดึงเกณฑ์เตือนภัยจาก warnLevels.ts (รวมทั้ง tele + flow) แทนการอ้าง FLOW_WARN_LEVELS ตรงๆ
  // ซึ่งไม่มีรหัส YR.01-YR.06 อยู่ ทำให้เส้นเตือนภัยหายไปเงียบๆ เมื่อเลือกสถานีกลุ่มนั้น
  const Levels = useMemo(
    () => getWarnLevel(COMBINED_WARN_LEVELS, selectedStation),
    [selectedStation]
  );

  const clean = (val: string | undefined): number => {
    if (!val) return NaN;
    const cleaned = val.replace(/[^\d.-]/g, "");
    const num = parseFloat(cleaned);
    return isNaN(num) ? NaN : num;
  };

  useEffect(() => {
    fetch(`${Path_URL}/data/ground_station.csv`)
      .then((response) => response.text())
      .then((csvText) => {
        Papa.parse(csvText, {
          header: true,
          skipEmptyLines: true,
          complete: (result) => {
            const rawData: any[] = result.data;
            if (!rawData.length) return;

            const parsedData: WaterLevelData[] = rawData
              .flatMap((row, index) => {
                const time = (index + 1).toString();
                return Object.keys(STATION_MAPPING).map((station) => ({
                  station,
                  elevation: clean(row[station]),
                  time,
                }));
              })
              .filter((item) => !isNaN(item.elevation));

            const minElevation = Math.min(...parsedData.map((item) => item.elevation));
            const calculatedShiftValue = minElevation < 0 ? Math.abs(minElevation) + 1 : 0;

            const shiftedData = parsedData.map((item) => ({
              ...item,
              elevation: item.elevation + calculatedShiftValue,
            }));

            setSecondData(shiftedData);
            setShiftValue(calculatedShiftValue);
            setLoading(false);
          },
        });
      });
  }, []);

  const stationData = useMemo(
    () => data.filter(item => item.station === selectedStation).sort((a, b) => a.time.localeCompare(b.time)),
    [data, selectedStation]
  );

  const groupedByDate = useMemo(() => {
    return stationData.reduce((acc, item) => {
      const date = item.time.split("T")[0];
      if (!acc[date]) acc[date] = [];
      acc[date].push(item);
      return acc;
    }, {} as Record<string, WaterLevelData[]>);
  }, [stationData]);

  const availableDates = useMemo(() => Object.keys(groupedByDate).sort(), [groupedByDate]);

  const currentSelectedData = useMemo(() => {
    const targetTime = `${selectedDate}T${selectedTime}`;
    return stationData.find((item) => item.time === targetTime);
  }, [stationData, selectedDate, selectedTime]);

  useEffect(() => {
    if (!availableDates.includes(selectedDate)) {
      setSelectedDate(availableDates[0] ?? "");
    }
  }, [availableDates, selectedDate]);

  const handlePlay = () => {
    setIsPlaying(prev => !prev);
  };

  useEffect(() => {
    if (!isPlaying) return;

    const interval = setInterval(() => {
      const times = (groupedByDate[selectedDate] || []).map((item) => item.time.split("T")[1]);

      const currentIndex = times.indexOf(selectedTime);
      const nextIndex = currentIndex + 1;

      if (nextIndex < times.length) {
        setSelectedTime(times[nextIndex]);
      } else {
        const currentDateIndex = availableDates.indexOf(selectedDate);
        const nextDate = availableDates[currentDateIndex + 1];
        if (nextDate) {
          setSelectedDate(nextDate);
          const newTimes = (groupedByDate[nextDate] || []).map((item) => item.time.split("T")[1]);
          setSelectedTime(newTimes[0]);
        } else {
          setIsPlaying(false);
        }
      }
    }, 400);

    return () => clearInterval(interval);
  }, [isPlaying, selectedTime, selectedDate, groupedByDate, availableDates]);

  useEffect(() => {
    const times = (groupedByDate[selectedDate] || []).map((item) => item.time.split("T")[1]);
    if (times.length > 0 && !times.includes(selectedTime)) {
      setSelectedTime(times[0]);
    }
  }, [selectedDate, groupedByDate, selectedTime]);

  const filteredSecondData = useMemo(
    () => secondData.filter((item) => item.station === selectedStation),
    [secondData, selectedStation]
  );

  const categories = useMemo(() => filteredSecondData.map((item) => item.time || ""), [filteredSecondData]);

  const elevationValue = currentSelectedData?.elevation ?? 0;

  const chartAnnotations = useMemo(() => {
    if (!Levels) return [];

    return [
      {
        y: Levels.normal + shiftValue,
        borderWidth: 2,
        strokeDashArray: 0,
        borderColor: "#69fc00ff",
        label: {
          position: "center",
          offsetY: 22,
          offsetX: -160,
          text: `ปกติ: ${Levels.normal.toFixed(2)} ม.รทก.`,
          style: {
            color: "#000",
            background: "#69fc00ff",
            fontWeight: "bold",
            fontSize: "0.8rem",
          },
        },
      },
      {
        y: Levels.watch + shiftValue,
        borderWidth: 2,
        strokeDashArray: 0,
        borderColor: "#FFD700",
        label: {
          position: "center",
          offsetY: 22,
          offsetX: -300,
          text: `เฝ้าระวัง: ${Levels.watch.toFixed(2)} ม.รทก.`,
          style: {
            color: "#333",
            background: "#FFD700",
            fontWeight: "bold",
            fontSize: "0.8rem",
          },
        },
      },
      {
        y: Levels.crisis + shiftValue,
        borderWidth: 2,
        strokeDashArray: 0,
        borderColor: "#FF0000",
        label: {
          position: "center",
          offsetY: -7,
          offsetX: -160,
          text: `วิกฤต: ${Levels.crisis.toFixed(2)} ม.รทก.`,
          style: {
            color: "#fff",
            background: "#FF0000",
            fontWeight: "bold",
            fontSize: "0.8rem",
          },
        },
      },
      {
        y: Levels.alert + shiftValue,
        borderWidth: 2,
        strokeDashArray: 0,
        borderColor: "orange",
        label: {
          position: "center",
          offsetY: -5,
          offsetX: -280,
          text: `เตือนภัย: ${Levels.alert.toFixed(2)} ม.รทก.`,
          style: {
            color: "#000",
            background: "orange",
            fontWeight: "bold",
            fontSize: "0.8rem",
          },
        },
      },
    ];
  }, [Levels, shiftValue]);

  const chartOptions = {
    chart: {
      type: "line" as const,
      height: 450,
      fontFamily: "Prompt",
      zoom: { enabled: false },
      foreColor: palette.text.secondary,
      toolbar: { show: false },
    },
    theme: { mode: palette.mode },
    annotations: {
      yaxis: [
        ...chartAnnotations,
        {
          y: elevationValue + shiftValue,
          borderColor: "#007bff",
          borderWidth: 0,
          label: {
            position: "center",
            offsetY: 0,
            offsetX: 10,
            text: `ระดับน้ำ: ${elevationValue.toFixed(2)} (ม.รทก.)`,
            style: { fontSize: "1rem", fontWeight: "bold" },
          },
        },
        {
          y: elevationValue + shiftValue,
          borderWidth: 0,
          label: {
            position: "right",
            offsetX: -10,
            offsetY: -10,
            text: `ตลิ่งขวา`,
            style: { fontSize: "0.8rem", fontWeight: "bold" },
          },
        },
        {
          y: elevationValue + shiftValue,
          borderWidth: 0,
          label: {
            position: "left",
            offsetX: 55,
            offsetY: -10,
            text: `ตลิ่งซ้าย`,
            style: { fontSize: "0.8rem", fontWeight: "bold" },
          },
        },
      ],
    },
    xaxis: {
      categories: categories,
      labels: { show: false },
    },
    tooltip: {
      x: {
        formatter: function (val: number) {
          return Number(val * 5).toFixed(2).toLocaleString() + " เมตร";
        },
      },
      y: {
        formatter: (value: any) => (value - shiftValue).toFixed(2) + " ม.รทก.",
      },
    },
    yaxis: {
      labels: {
        formatter: (val: any) => Number(val - shiftValue).toFixed(0),
        style: { fontSize: "1rem" },
      },
      title: {
        text: "ระดับ (ม.รทก.)",
        style: { fontSize: "1rem" },
      },
    },
    stroke: {
      width: [1, 3],
      curve: "straight" as const,
      dashArray: [7, 0],
    },
    colors: [levelColor, "#744111"],
    fill: {
      gradient: {
        shade: "light",
        type: "vertical",
        shadeIntensity: 0.5,
        opacityFrom: 1,
        opacityTo: 1,
        stops: [10, 90],
        inverseColors: false,
        blendMode: "multiply",
      },
    },
  };

  const chartSeries = [
    {
      name: "ระดับน้ำจากแบบจำลอง (ม.รทก.)",
      data: Array(filteredSecondData.length).fill(elevationValue + shiftValue),
      type: "area",
    },
    {
      name: "Ground (พื้นดิน)",
      data: filteredSecondData.map((item) => item.elevation),
      type: "area",
    },
  ];

  if (loading) return <ForecastSkeleton section="station" />;

  return (
    <Box>
      <Typography component="h2" gutterBottom sx={{ ...titleStyle, fontWeight: 700, color: "text.primary" }}>
        ระดับน้ำรายชั่วโมงจากแบบจำลอง · สถานี {selectedStation}
      </Typography>

      <Box sx={{ ...overviewMenu, mb: 2, alignItems: "center" }}>
        <Select size="small" value={selectedStation} onChange={event => setSelectedStation(event.target.value)}
          inputProps={{ "aria-label": "สถานีระดับน้ำรายชั่วโมง" }}
          sx={{ ...overviewPill, px: 0, flex: { xs: "1 1 100%", sm: "0 1 auto" } }}>
          {Object.keys(STATION_MAPPING).map(station => <MenuItem key={station} value={station}>{station}</MenuItem>)}
        </Select>
        <Select size="small" value={selectedDate} onChange={event => setSelectedDate(event.target.value)}
          inputProps={{ "aria-label": "วันที่ระดับน้ำรายชั่วโมง" }}
          sx={{ ...overviewPill, px: 0, minWidth: 0, flex: { xs: "1 1 155px", sm: "0 1 auto" } }}>
          {availableDates.map(date => <MenuItem key={date} value={date}>{formatThaiDay(date)}</MenuItem>)}
        </Select>
        {selectedDate && (
          <Select size="small" value={selectedTime} onChange={event => setSelectedTime(event.target.value)}
            inputProps={{ "aria-label": "เวลาระดับน้ำรายชั่วโมง" }}
            sx={{ ...overviewPill, px: 0, flex: { xs: "1 1 86px", sm: "0 1 auto" } }}>
            {(groupedByDate[selectedDate] || []).map(item => {
              const time = item.time.split("T")[1];
              return <MenuItem key={item.time} value={time}>{time}</MenuItem>;
            })}
          </Select>
        )}
        <Box sx={overviewMenu}>
          <Button variant="outlined" size="small" startIcon={<ArrowBack />} sx={overviewPill}
            onClick={() => setSelectedDate(availableDates[Math.max(0, availableDates.indexOf(selectedDate) - 1)])}
            disabled={availableDates.indexOf(selectedDate) <= 0}>ก่อนหน้า</Button>
          <Button variant={isPlaying ? "contained" : "outlined"} size="small" onClick={handlePlay}
            sx={isPlaying ? { ...overviewPill, color: "primary.contrastText", bgcolor: "primary.main" } : overviewPill}>
            {isPlaying ? "หยุด" : "เล่น"}
          </Button>
          <Button variant="outlined" size="small" endIcon={<ArrowForward />} sx={overviewPill}
            onClick={() => setSelectedDate(availableDates[Math.min(availableDates.length - 1, availableDates.indexOf(selectedDate) + 1)])}
            disabled={availableDates.indexOf(selectedDate) >= availableDates.length - 1}>ถัดไป</Button>
        </Box>
      </Box>

      {currentSelectedData ? (
        <>
          <Box sx={{ width: "100%", height: chartHeight }}>
            <ApexChart options={chartOptions} series={chartSeries} type="line" height={chartHeight} />
          </Box>
          <Typography sx={{ mt: 2, ...titleStyle, textAlign: "center", color: levelColor, fontWeight: "bold" }}>
            ระดับน้ำ ณ เวลาที่เลือก {elevationValue.toFixed(2)} ม.รทก.
          </Typography>
        </>
      ) : (
        <Typography color="text.secondary">ไม่มีข้อมูลระดับน้ำในช่วงที่เลือก</Typography>
      )}
    </Box>
  );
};

export default WaterLevelChart;
