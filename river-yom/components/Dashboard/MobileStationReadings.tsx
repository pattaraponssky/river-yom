import type { ReactNode } from 'react';
import { Box, Chip, Paper, Skeleton, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { formatReadingTime, readingNumber } from '@/components/HydroMap/utils/readingUtils';
import { getWarnLevel, type WarnLevel } from '@/lib/warnLevels';

type StationMetric = {
  label: string;
  value: string | null;
  unit: string;
  comparison?: ReactNode;
  fullWidth?: boolean;
  color?: 'success.main' | 'error.main' | 'text.primary';
};

export function dailyWaterStatus(levels: Record<string, WarnLevel>, code: string, reading: unknown) {
  const value = readingNumber(reading);
  const threshold = getWarnLevel(levels, code);
  if (value === null) return { label: 'ไม่มีข้อมูลระดับน้ำ', color: 'default', priority: -1 } as const;
  if (!threshold) return undefined;
  if (value >= threshold.crisis) return { label: 'วิกฤต', color: 'error', priority: 3 } as const;
  if (value >= threshold.alert) return { label: 'เตือนภัย', color: 'warning', priority: 2 } as const;
  if (value >= threshold.watch) return { label: 'เฝ้าระวัง', color: 'warning', priority: 1 } as const;
  return { label: 'ปกติ', color: 'success', priority: 0 } as const;
}

export function ReadingTime({ datetime }: { datetime?: string | null }) {
  return (
    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25, lineHeight: 1.4 }}>
      {datetime ? formatReadingTime(datetime) : 'ไม่พบเวลาตรวจวัด'}
    </Typography>
  );
}

export function WaterStatusBadge({ status }: { status: ReturnType<typeof dailyWaterStatus> }) {
  if (!status) return null;
  return <Chip size="small" variant="outlined" label={status.label} color={status.color} sx={theme => ({
    maxWidth: '100%',
    ...(status.priority === 1 && { color: theme.palette.mode === 'dark' ? '#ffe082' : '#765600', borderColor: '#d3a500' }),
  })} />;
}

export type MobileStationReading = {
  code: string;
  name: string;
  province?: string;
  datetime?: string | null;
  metrics: StationMetric[];
  details?: StationMetric[];
  waterStatus?: ReturnType<typeof dailyWaterStatus>;
};

function MetricGrid({ metrics, primary = false }: { metrics: StationMetric[]; primary?: boolean }) {
  return (
    <Box component="dl" sx={{
      display: 'grid', gridTemplateColumns: metrics.length === 1 ? 'minmax(0, 1fr)' : 'repeat(2, minmax(0, 1fr))',
      gap: 0.75, m: 0, mt: 0.75,
    }}>
      {metrics.map(({ label, value, unit, comparison, fullWidth, color }) => (
        <Box key={label} sx={{ minWidth: 0, p: 0.875, borderRadius: 1.5, overflowWrap: 'anywhere',
          gridColumn: fullWidth ? '1 / -1' : undefined,
          bgcolor: primary ? 'action.hover' : undefined }}>
          <Typography component="dt" variant="caption" color="text.secondary" sx={{ lineHeight: 1.35 }}>
            {label}
          </Typography>
          <Box component="dd" sx={{ m: 0, mt: 0.35 }}>
            <Typography variant="body2" color={value === null ? 'text.secondary' : color ?? 'text.primary'}
              sx={{ fontWeight: 700, lineHeight: 1.3, fontSize: primary ? '1rem' : undefined, fontVariantNumeric: 'tabular-nums' }}>
              {value ?? 'ไม่มีข้อมูล'}{' '}
              {value !== null && unit && <Typography component="span" variant="caption" color="text.secondary">{unit}</Typography>}
            </Typography>
            {comparison && <Box sx={{ mt: 0.5, '& p': { fontSize: '0.75rem' }, '& button': { minHeight: 40 } }}>{comparison}</Box>}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

export default function MobileStationReadings({ label, status, stations }: {
  label: string;
  status: 'loading' | 'ready' | 'error';
  stations: MobileStationReading[];
}) {
  return (
    <Box sx={{ display: { xs: 'block', md: 'none' } }} aria-busy={status === 'loading'}>
      {status === 'loading' ? (
        <Skeleton variant="rounded" height={145} aria-label="กำลังโหลดข้อมูลสถานี" />
      ) : status === 'error' || !stations.length ? (
        <Typography variant="body2" role="status" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
          {status === 'error' ? 'โหลดข้อมูลส่วนนี้ไม่สำเร็จ' : 'ยังไม่มีข้อมูล'}
        </Typography>
      ) : (
        <Box component="ul" aria-label={label} sx={{
          display: 'grid', gap: 1, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
          listStyle: 'none', m: 0, p: 0,
        }}>
          {stations.map(station => (
            <Paper key={station.code} component="li" variant="outlined" sx={{ minWidth: 0, p: 1.25, borderRadius: 2 }}>
              <Typography component="h4" fontWeight={700} sx={{ fontSize: '0.9rem', overflowWrap: 'anywhere' }}>
                {station.name || station.code}
              </Typography>
              {(station.name || station.province) && (
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.78rem', overflowWrap: 'anywhere' }}>
                  {[station.name && station.code, station.province].filter(Boolean).join(' · ')}
                </Typography>
              )}
              {station.waterStatus && <Box sx={{ mt: 0.5 }}><WaterStatusBadge status={station.waterStatus} /></Box>}
              <MetricGrid metrics={station.metrics} primary />
              <ReadingTime datetime={station.datetime} />
              {!!station.details?.length && (
                <Box component="details" sx={{
                  mt: 0.75, borderTop: 1, borderColor: 'divider',
                  '&[open] .reading-expand': { transform: 'rotate(180deg)' },
                }}>
                  <Box component="summary" sx={{
                    display: 'flex', justifyContent: 'space-between', gap: 0.75, alignItems: 'center', minHeight: 44,
                    cursor: 'pointer', color: 'primary.main', typography: 'body2', fontWeight: 600,
                    '&::-webkit-details-marker': { display: 'none' },
                  }}>
                    รายละเอียดเพิ่มเติม <ExpandMoreIcon className="reading-expand" fontSize="small" aria-hidden />
                  </Box>
                  <MetricGrid metrics={station.details} />
                </Box>
              )}
            </Paper>
          ))}
        </Box>
      )}
    </Box>
  );
}
