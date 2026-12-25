import type { ReactNode } from 'react';
import { Box, Stack, Typography, alpha, type PaletteMode } from '@mui/material';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import { formatThaiDay } from '@/lib/utility';

export const overviewCard = {
  minWidth: 0, borderRadius: 3, p: { xs: 1.5, md: 2.5 }, scrollMarginTop: '88px',
};

export const overviewMenu = {
  display: 'flex', flexWrap: 'wrap', gap: 0.75, minWidth: 0,
};

export const overviewPill = {
  minHeight: 40, px: { xs: 1, sm: 1.5 }, borderRadius: 999, fontWeight: 600,
  borderColor: 'divider', bgcolor: 'action.hover', color: 'text.primary',
  '&.Mui-selected, &.Mui-selected:hover': { bgcolor: 'primary.main', color: 'primary.contrastText', borderColor: 'primary.main' },
};

const accents = {
  blue: ['#215a91', '#9acbff'],
  teal: ['#08665e', '#8adbc9'],
  orange: ['#a14c08', '#ffc18a'],
  green: ['#376c32', '#a9d99e'],
  purple: ['#695085', '#d1b7f0'],
  slate: ['#516473', '#b4c5d1'],
} as const;

export function waterTone(tone: keyof typeof accents, mode: PaletteMode) {
  const dark = mode === 'dark';
  const accent = accents[tone][dark ? 1 : 0];
  return { accent, tint: alpha(accent, dark ? 0.13 : 0.08), border: alpha(accent, 0.45) };
}

export function WaterOverview({ title, description, visual, date, plain = false, children }: {
  title: string;
  description?: string;
  visual?: ReactNode;
  date: Date | string | null;
  plain?: boolean;
  children: ReactNode;
}) {
  return (
    <Stack spacing={{ xs: 1.5, md: 2.5 }} sx={{
      width: '100%', minWidth: 0, px: { xs: 1.25, sm: 2 }, py: { xs: 1.5, md: 2.5 },
      bgcolor: theme => plain || theme.palette.mode === 'dark' ? 'background.default' : '#edf3f8',
    }}>
      <Stack component="header" id="card-daily" direction={{ xs: 'column', sm: visual ? 'column' : 'row', md: 'row' }}
        alignItems={{ xs: 'stretch', sm: visual ? 'stretch' : 'center', md: 'center' }}
        justifyContent="space-between" gap={visual ? { xs: 1.5, md: 3 } : 1}
        sx={{ px: plain ? 0 : { xs: 2, md: 3 }, py: plain ? 1 : 2, borderRadius: 3,
          color: plain ? 'text.primary' : '#fff', bgcolor: plain ? 'transparent' : '#123053',
          backgroundImage: plain ? 'none' : 'linear-gradient(110deg, #112b4b 12%, #175474 100%)' }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography component="h1" sx={{ fontSize: visual ? { xs: '1.5rem', md: '2rem', lg: '2.25rem' } : { xs: '1.25rem', md: '1.65rem' },
            fontWeight: 700, lineHeight: visual ? 1.35 : undefined, overflowWrap: 'anywhere' }}>
            {title}
          </Typography>
          {description && (
            <Typography variant="body2" sx={{ color: plain ? 'text.secondary' : '#d2e8f5', mt: 0.75, maxWidth: 560, lineHeight: 1.7 }}>
              {description}
            </Typography>
          )}
        </Box>
        {date && (
          <Box sx={{ display: 'flex', gap: 0.75, alignItems: 'center', px: 1.25, py: 0.5, borderRadius: 999,
            bgcolor: plain ? 'transparent' : '#ffffff14', border: 1,
            borderColor: plain ? 'divider' : '#ffffff40', flexShrink: 0,
            alignSelf: { xs: 'flex-start', sm: 'center' } }}>
            <CalendarTodayOutlinedIcon aria-hidden sx={{ fontSize: 15 }} />
            <Typography component="time" dateTime={typeof date === 'string' ? date : date.toISOString()} variant="body2">
              {formatThaiDay(typeof date === 'string' ? `${date}T12:00:00` : date.toString())}
            </Typography>
          </Box>
        )}
        {visual}
      </Stack>
      {children}
    </Stack>
  );
}
