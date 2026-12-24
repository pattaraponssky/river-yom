import { alpha, Box, Chip, Paper, Stack, Typography } from '@mui/material';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import type { useHydroData } from '@/components/HydroMap/hooks/useHydroData';
import { formatReadingTime, readingNumber } from '@/components/HydroMap/utils/readingUtils';
import {
  FLOW_WARN_LEVELS, GATE_WARN_LEVELS, TELE_WARN_LEVELS, WARN_LEVEL_COLORS, getWarnLevel,
} from '@/lib/warnLevels';

type HydroData = ReturnType<typeof useHydroData>;

const severityStyles = {
  crisis: { label: 'วิกฤต', order: 0, light: '#a82424', dark: '#ffb4ab' },
  alert: { label: 'เตือนภัย', order: 1, light: '#914600', dark: '#ffc184' },
  watch: { label: 'เฝ้าระวัง', order: 2, light: '#705100', dark: '#ffe08a' },
} as const;

type Severity = keyof typeof severityStyles;

interface WaterAlert {
  id: string;
  code: string;
  name: string;
  source: string;
  datetime: string;
  value: number;
  threshold: number;
  severity: Severity;
}

const number = new Intl.NumberFormat('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function getStationAlerts(data: HydroData) {
  const sources = [
    { type: 'tele', label: 'สถานีโครงการ', info: data.teleInfo, levels: TELE_WARN_LEVELS,
      rows: data.latestTeleData.map(row => ({ ...row, level: row.wl })) },
    { type: 'flow', label: 'สถานีน้ำท่า', info: data.flowInfo, levels: FLOW_WARN_LEVELS,
      rows: data.latestFlowData.map(row => ({ ...row, level: row.wl })) },
    { type: 'gate', label: 'น้ำเหนือประตู', info: data.gateInfo, levels: GATE_WARN_LEVELS,
      rows: data.latestGateData.map(row => ({ ...row, level: row.wl_upper })) },
  ];

  const alerts: WaterAlert[] = [];
  let evaluated = 0;

  for (const { type, label, info, levels, rows } of sources) {
    const names = new Map(info.map(station => [String(station.sta_code), station.sta_name]));
    const latest = new Map<string, (typeof rows)[number]>();
    for (const row of rows) {
      const code = String(row.sta_code);
      if (typeof row.datetime !== 'string' || !row.datetime.trim()) continue;
      const previous = latest.get(code);
      if (!previous || row.datetime > previous.datetime) latest.set(code, row);
    }

    for (const [code, row] of latest) {
      const thresholds = getWarnLevel(levels, code);
      const value = readingNumber(row.level);
      if (!thresholds || value === null) continue;
      evaluated++;
      if (value < thresholds.watch) continue;
      const severity = value >= thresholds.crisis ? 'crisis' : value >= thresholds.alert ? 'alert' : 'watch';
      alerts.push({
        id: `${type}:${code}`, code, name: names.get(code)?.trim() || code,
        source: label, datetime: row.datetime, value, threshold: thresholds[severity], severity,
      });
    }
  }

  alerts.sort((a, b) => severityStyles[a.severity].order - severityStyles[b.severity].order
    || a.code.localeCompare(b.code, 'en', { numeric: true }));
  return { alerts, evaluated };
}

export default function StationWaterAlerts({ data }: { data: HydroData }) {
  const { alerts, evaluated } = getStationAlerts(data);
  const { waterReadingsStatus: status } = data;
  const counts = { crisis: 0, alert: 0, watch: 0 };
  for (const { severity } of alerts) counts[severity]++;

  const detail = status === 'loading' ? 'กำลังโหลดระดับน้ำล่าสุด…'
    : status === 'error' ? 'โหลดข้อมูลระดับน้ำไม่สำเร็จ'
    : evaluated === 0 ? 'ยังไม่มีค่าระดับน้ำสำหรับเทียบเกณฑ์'
    : alerts.length ? `${alerts.length} สถานีถึงเกณฑ์ จาก ${evaluated} สถานีที่มีข้อมูล`
    : `ไม่พบสถานีถึงเกณฑ์เฝ้าระวังจาก ${evaluated} สถานีที่มีข้อมูล`;

  return (
    <Paper component="section" variant="outlined" id="water-alerts" aria-labelledby="water-alerts-title"
      aria-busy={status === 'loading'} sx={{
        minWidth: 0, p: { xs: 1.5, md: 2 }, borderRadius: 3,
        ...(alerts.length ? { borderColor: 'warning.main' } : {}),
      }}>
      <Stack direction="row" alignItems="flex-start" spacing={1.25}>
        <Box sx={theme => ({
          display: 'grid', placeItems: 'center', borderRadius: 2, width: 38, height: 38, flexShrink: 0,
          bgcolor: alpha(alerts.length ? theme.palette.warning.main : theme.palette.info.main, 0.12),
          color: alerts.length ? 'warning.main' : 'info.main',
        })}>
          <WarningAmberOutlinedIcon aria-hidden fontSize="small" />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="h2" id="water-alerts-title" fontWeight={700}>แจ้งเตือนระดับน้ำ</Typography>
          <Typography role="status" variant="body2" color="text.secondary">
            {detail}{status === 'partial' && ' · โหลดข้อมูลได้บางกลุ่ม'}
          </Typography>
        </Box>
        {alerts.length > 0 && (
          <Stack direction="row" gap={0.5} useFlexGap flexWrap="wrap" sx={{ display: { xs: 'none', sm: 'flex' } }}>
            {(Object.keys(severityStyles) as Severity[]).filter(level => counts[level] > 0).map(level => (
              <Chip key={level} size="small" label={`${severityStyles[level].label} ${counts[level]}`}
                sx={theme => ({
                  fontWeight: 600, bgcolor: alpha(severityStyles[level][theme.palette.mode], 0.14),
                  color: severityStyles[level][theme.palette.mode],
                })} />
            ))}
          </Stack>
        )}
      </Stack>

      {alerts.length > 0 && (
        <Box component="ul" sx={{
          listStyle: 'none', p: 0, mb: 0, mt: 1.25, display: 'grid', gap: 0.75,
          gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: 'repeat(2,minmax(0,1fr))', lg: 'repeat(3,minmax(0,1fr))' },
        }}>
          {alerts.map(({ id, code, name, source, datetime, value, threshold, severity }) => {
            const style = severityStyles[severity];
            return (
              <Box key={id} component="li" sx={theme => ({
                minWidth: 0, borderRadius: 2, py: 0.875, px: 1.25,
                bgcolor: alpha(style[theme.palette.mode], theme.palette.mode === 'dark' ? 0.09 : 0.08),
                borderInlineStart: `3px solid ${WARN_LEVEL_COLORS[severity]}`,
              })}>
                <Stack direction="row" justifyContent="space-between" alignItems="baseline" gap={0.5} flexWrap="wrap">
                  <Typography component="h3" variant="body2" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                    {name === code ? code : `${code} · ${name}`}
                  </Typography>
                  <Typography variant="caption" sx={theme => ({ color: style[theme.palette.mode], fontWeight: 700 })}>
                    {style.label}
                  </Typography>
                </Stack>
                <Typography variant="body2" sx={{ mt: 0.25 }}>
                  {source} <Box component="strong" sx={{ fontVariantNumeric: 'tabular-nums' }}>{number.format(value)} ม.รทก.</Box>
                  <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.75rem' }}> · เกณฑ์ {number.format(threshold)}</Box>
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.15 }}>
                  {formatReadingTime(datetime)}
                </Typography>
              </Box>
            );
          })}
        </Box>
      )}
    </Paper>
  );
}
