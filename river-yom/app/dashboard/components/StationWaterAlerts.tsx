import { Accordion, AccordionDetails, AccordionSummary, alpha, Box, Chip, Link, Paper, Stack, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import WaterOutlinedIcon from '@mui/icons-material/WaterOutlined';
import type { useHydroData } from '@/components/HydroMap/hooks/useHydroData';
import { formatReadingTime, readingNumber } from '@/components/HydroMap/utils/readingUtils';
import {
  FLOW_WARN_LEVELS, GATE_WARN_LEVELS, TELE_WARN_LEVELS, WARN_LEVEL_COLORS, getBankLevel, getWarnLevel,
} from '@/lib/warnLevels';
import type { StationSelection } from './mapStations';

type HydroData = ReturnType<typeof useHydroData>;
type OnSelectStation = (selection: StationSelection) => void;

const severityStyles = {
  crisis: { label: 'วิกฤต', order: 0, light: '#a82424', dark: '#ffb4ab', surface: ['#ffe8e8', '#3a242b'] },
  alert: { label: 'เตือนภัย', order: 1, light: '#914600', dark: '#ffc184', surface: ['#ffebd5', '#3b2c23'] },
  watch: { label: 'เฝ้าระวัง', order: 2, light: '#705100', dark: '#ffe08a', surface: ['#fff5d2', '#373120'] },
} as const;

type Severity = keyof typeof severityStyles;

interface WaterAlert extends StationSelection {
  id: string;
  name: string;
  source: string;
  datetime: string;
  value: number;
  threshold: number;
  bank?: number;
  severity: Severity;
}

const number = new Intl.NumberFormat('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function formatDistance(distance: number) {
  return distance < 0.01 ? '< 0.01' : number.format(distance);
}

type NearBankStation = StationSelection & { id: string; name: string; location: string; distance: number; bank: number };

function getStationConditions(data: HydroData, includeNearBank: boolean) {
  const sources = [
    { type: 'tele', label: 'สถานีโครงการ', info: data.teleInfo, levels: TELE_WARN_LEVELS,
      rows: data.latestTeleData.map(row => ({ ...row, level: row.wl })) },
    { type: 'flow', label: 'สถานีน้ำท่า', info: data.flowInfo, levels: FLOW_WARN_LEVELS,
      rows: data.latestFlowData.map(row => ({ ...row, level: row.wl })) },
    { type: 'gate', label: 'น้ำเหนือประตู', info: data.gateInfo, levels: GATE_WARN_LEVELS,
      rows: data.latestGateData.map(row => ({ ...row, level: row.wl_upper })) },
  ] as const;

  const alerts: WaterAlert[] = [];
  const nearBank: NearBankStation[] = [];
  let evaluated = 0;

  for (const { type, label, info, levels, rows } of sources) {
    const stations = new Map(info.map(station => [String(station.sta_code), station]));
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
      const station = stations.get(code);
      const name = station?.sta_name?.trim() || code;
      const id = `${type}:${code}`;
      const bank = getBankLevel(levels, code);
      if (includeNearBank && bank !== undefined) {
        nearBank.push({ id, layer: type, code, name, location: station?.river?.trim() || label, distance: bank - value, bank });
      }
      if (value < thresholds.watch) continue;
      const severity = value >= thresholds.crisis ? 'crisis' : value >= thresholds.alert ? 'alert' : 'watch';
      alerts.push({
        id, layer: type, code, name, source: label, datetime: row.datetime, value, threshold: thresholds[severity], severity, bank,
      });
    }
  }

  alerts.sort((a, b) => severityStyles[a.severity].order - severityStyles[b.severity].order
    || a.code.localeCompare(b.code, 'en', { numeric: true }));
  nearBank.sort((a, b) => Math.abs(a.distance) - Math.abs(b.distance) || a.distance - b.distance || a.id.localeCompare(b.id, 'en', { numeric: true }));
  return { alerts, evaluated, nearBank: nearBank.slice(0, 6) };
}

function StationName({ name, onClick }: { name: string; onClick?: () => void }) {
  return onClick ? (
    <Link component="button" type="button" color="text.primary" onClick={onClick}
      variant="inherit" underline="always" sx={{
        textAlign: 'start', verticalAlign: 'baseline', minHeight: 32, fontWeight: 'inherit', overflowWrap: 'anywhere',
        '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
      }}>
      {name}
    </Link>
  ) : name;
}

function nearBankColor(distance: number) {
  if (distance < 0) return 'error.main'; // over bank
  if (distance === 0) return 'error.main'; // at bank
  return 'success.main'; // below bank (close to bank)
}

function NearBankCard({ stations, status, onSelectStation }: {
  stations: NearBankStation[];
  status: HydroData['waterReadingsStatus'];
  onSelectStation?: OnSelectStation;
}) {
  return (
    <Accordion defaultExpanded disableGutters variant="outlined" sx={{
      '&.MuiAccordion-root': { borderRadius: 2 }, '&::before': { display: 'none' },
    }}>
      <AccordionSummary id="near-bank-title" aria-controls="near-bank-stations"
        expandIcon={<ExpandMoreIcon aria-hidden />} sx={{ px: 1.25 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography fontWeight={700} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <WaterOutlinedIcon aria-hidden sx={{ fontSize: 18, color: 'secondary.main' }} />
            ระดับน้ำเทียบแนวตลิ่ง
          </Typography>
          <Typography variant="caption" display="block" color="text.secondary">
            เรียงจากสถานีที่ระดับน้ำใกล้ระดับตลิ่งที่สุด
          </Typography>
          <Typography variant="caption" color="text.secondary">
            ระยะถึงตลิ่งสีเขียว · ล้นตลิ่งสีแดง
          </Typography>
        </Box>
      </AccordionSummary>
      <AccordionDetails sx={{ px: 1.25, pt: 0, pb: 0.75 }}>
        {stations.length ? (
          <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {stations.map(({ id, layer, code, name, location, distance, bank }) => (
              <Box key={id} component="li" sx={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                gap: 1, py: 0.875, borderTop: 1, borderColor: 'divider',
              }}>
                <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                  <Typography variant="body2" fontWeight={700}>
                    <StationName name={name} onClick={onSelectStation && (() => onSelectStation({ layer, code }))} />
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {location}
                    {' · '}<Box component="span" sx={{ color: 'secondary.main', fontWeight: 700 }}>ระดับตลิ่ง {number.format(bank)} ม.</Box>
                  </Typography>
                </Box>
                <Typography variant="body2" fontWeight={700} sx={{ flexShrink: 0, fontVariantNumeric: 'tabular-nums', color: nearBankColor(distance) }}>
                  {distance < 0 ? `สูงกว่าตลิ่ง ${formatDistance(Math.abs(distance))} ม.` : distance === 0 ? 'ถึงตลิ่งแล้ว' : `อีก ${formatDistance(distance)} ม.`}
                </Typography>
              </Box>
            ))}
          </Box>
        ) : (
          <Typography role="status" variant="body2" color="text.secondary" sx={{ pb: 0.5 }}>
            {status === 'loading' ? 'กำลังโหลดระดับน้ำล่าสุด…'
              : status === 'error' ? 'โหลดข้อมูลระดับน้ำไม่สำเร็จ'
              : 'ไม่มีข้อมูลสถานีที่ระดับน้ำต่ำกว่าตลิ่ง'}
          </Typography>
        )}
      </AccordionDetails>
    </Accordion>
  );
}

export default function StationWaterAlerts({ data, inMapPanel = false, onSelectStation }: {
  data: HydroData;
  inMapPanel?: boolean;
  onSelectStation?: OnSelectStation;
}) {
  const { alerts, evaluated, nearBank } = getStationConditions(data, inMapPanel);
  const id = inMapPanel ? 'map-water-alerts' : 'water-alerts';
  const { waterReadingsStatus: status } = data;
  const counts = { crisis: 0, alert: 0, watch: 0 };
  for (const { severity } of alerts) counts[severity]++;

  const detail = status === 'loading' ? 'กำลังโหลดระดับน้ำล่าสุด…'
    : status === 'error' ? 'โหลดข้อมูลระดับน้ำไม่สำเร็จ'
    : evaluated === 0 ? 'ยังไม่มีค่าระดับน้ำสำหรับเทียบเกณฑ์'
    : alerts.length ? `${alerts.length} สถานีถึงเกณฑ์ จาก ${evaluated} สถานีที่มีข้อมูล`
    : `ไม่พบสถานีถึงเกณฑ์เฝ้าระวังจาก ${evaluated} สถานีที่มีข้อมูล`;

  if (inMapPanel) {
    return <NearBankCard stations={nearBank} status={status} onSelectStation={onSelectStation} />;
  }

  const warningSection = (
    <Paper component="section" variant="outlined" id={id} aria-labelledby={`${id}-title`}
      aria-busy={status === 'loading'} sx={{
        minWidth: 0, borderRadius: 3, p: { xs: 1.5, md: 2 },
        borderColor: alerts.length ? 'warning.main' : 'divider',
      }}>
      <Stack direction="row" alignItems="flex-start" spacing={1.25}>
        <Box sx={theme => ({
          display: 'grid', placeItems: 'center', borderRadius: 2, width: 38, height: 38, flexShrink: 0,
          bgcolor: alpha(theme.palette.error.main, 0.12),
          color: 'error.main',
        })}>
          <WarningAmberOutlinedIcon aria-hidden fontSize="small" />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="h2" id={`${id}-title`} fontWeight={700}>แจ้งเตือนระดับน้ำ</Typography>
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
          {alerts.map(({ id, layer, code, name, source, datetime, value, threshold, severity }) => {
            const style = severityStyles[severity];
            return (
              <Box key={id} component="li" sx={theme => ({
                minWidth: 0, borderRadius: 2, py: 0.875, px: 1.25,
                bgcolor: alpha(style[theme.palette.mode], theme.palette.mode === 'dark' ? 0.09 : 0.08),
                borderInlineStart: `3px solid ${WARN_LEVEL_COLORS[severity]}`,
              })}>
                <Stack direction="row" justifyContent="space-between" alignItems="baseline" gap={0.5} flexWrap="wrap">
                  <Typography component="h3" variant="body2" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                    <StationName name={name === code ? code : `${code} · ${name}`}
                      onClick={onSelectStation && (() => onSelectStation({ layer, code }))} />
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

  return warningSection;

  return (
    <Stack spacing={1.25}>
      {warningSection}
      <NearBankCard stations={nearBank} status={status} onSelectStation={onSelectStation} />
      {(alerts.length > 0 || nearBank.length > 0) && (
        <Typography variant="caption" color="error">
          สถานีที่ไม่มีค่าระดับตลิ่งใช้เกณฑ์วิกฤตเป็นระดับอ้างอิง
        </Typography>
      )}
    </Stack>
  );
}
