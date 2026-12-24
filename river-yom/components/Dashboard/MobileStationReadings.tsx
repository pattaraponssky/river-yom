import type { ReactNode } from 'react';
import { Box, Paper, Skeleton, Typography, alpha } from '@mui/material';
import { formatReadingTime } from '@/components/HydroMap/utils/readingUtils';

type StationMetric = {
  label: string;
  value: ReactNode;
  unit: string;
  comparison?: ReactNode;
};

export type MobileStationReading = {
  code: string;
  name: string;
  province?: string;
  datetime?: string | null;
  metrics: StationMetric[];
};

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
              {station.datetime && (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                  {formatReadingTime(station.datetime)}
                </Typography>
              )}
              <Box component="dl" sx={{
                display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 0.75, m: 0, mt: 1,
              }}>
                {station.metrics.map(({ label: metricLabel, value, unit, comparison }) => (
                  <Box key={metricLabel} sx={{
                    minWidth: 0, p: 0.875, borderRadius: 1.5, overflowWrap: 'anywhere',
                    bgcolor: theme => alpha(theme.palette.info.main, theme.palette.mode === 'dark' ? 0.14 : 0.065),
                  }}>
                    <Typography component="dt" variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.35 }}>
                      {metricLabel}
                    </Typography>
                    <Box component="dd" sx={{ m: 0, mt: 0.5 }}>
                      <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.25, fontVariantNumeric: 'tabular-nums' }}>
                        {value ?? '—'}{' '}
                        <Typography component="span" variant="caption" color="text.secondary" sx={{ lineHeight: 1.25 }}>
                          {unit}
                        </Typography>
                      </Typography>
                      {comparison && (
                        <Box sx={{
                          mt: 0.5, '& p': { fontSize: '0.75rem' },
                          '& button': { minHeight: 40, textAlign: 'start' },
                        }}>
                          {comparison}
                        </Box>
                      )}
                    </Box>
                  </Box>
                ))}
              </Box>
            </Paper>
          ))}
        </Box>
      )}
    </Box>
  );
}
