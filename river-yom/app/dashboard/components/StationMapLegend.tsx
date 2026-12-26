import { useId, useState } from 'react';
import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import { Path_URL } from '@/lib/utility';
import { dryRainMarkerIcon, stationLayers, teleMarkerIcons } from './mapStations';

const stationSymbols = [
  stationLayers.flow,
  stationLayers.gate,
  { label: 'สถานีน้ำฝน · มีฝน', icon: stationLayers.rain.icon },
  { label: 'สถานีน้ำฝน · ฝนเป็นศูนย์หรือไม่มีค่า', icon: dryRainMarkerIcon },
];

const warningSymbols = [
  { label: 'เขียว · ยังไม่ถึงเกณฑ์เฝ้าระวัง', icon: teleMarkerIcons.normal },
  { label: 'เหลือง · เฝ้าระวัง', icon: teleMarkerIcons.watch },
  { label: 'ส้ม · เตือนภัย', icon: teleMarkerIcons.alert },
  { label: 'แดง · วิกฤต', icon: teleMarkerIcons.crisis },
];

function SymbolList({ symbols }: { symbols: { label: string; icon: string }[] }) {
  return (
    <Stack component="ul" spacing={0.5} sx={{ listStyle: 'none', m: 0, p: 0 }}>
      {symbols.map(({ label, icon }) => (
        <Stack key={label} component="li" direction="row" spacing={0.75} alignItems="center">
          <Box component="img" src={`${Path_URL}/images/icons/${icon}`} alt="" width={21} height={21} sx={{ flexShrink: 0 }} />
          <Typography variant="caption">{label}</Typography>
        </Stack>
      ))}
    </Stack>
  );
}

export default function StationMapLegend() {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <Box sx={{ position: 'absolute', left: { xs: 8, sm: 12 }, bottom: 36, zIndex: 1,
      maxWidth: 'calc(100% - 16px)', display: 'flex', flexDirection: 'column-reverse', alignItems: 'flex-start', gap: 0.75 }}>
      <Button size="small" variant="outlined" startIcon={<HelpOutlineIcon />}
        endIcon={open ? <KeyboardArrowDownIcon /> : <KeyboardArrowUpIcon />}
        aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(current => !current)}
        sx={{ minHeight: 40, borderRadius: 999, px: 1.5, bgcolor: 'background.paper', color: 'text.primary',
          borderColor: 'divider', boxShadow: 2, '&:hover': { bgcolor: 'background.paper' } }}>
        คำอธิบายแผนที่
      </Button>
      <Paper component="section" variant="outlined" id={panelId} aria-label="สัญลักษณ์และวิธีใช้แผนที่" hidden={!open}
        tabIndex={open ? 0 : undefined} sx={{ width: 280, maxWidth: '100%', maxHeight: 'min(19rem, 50svh)',
          overflowY: 'auto', overscrollBehavior: 'contain', borderRadius: 2, p: 1.25, boxShadow: 3 }}>
        <Stack spacing={1}>
          <Box>
            <Typography component="h3" variant="body2" fontWeight={700} sx={{ mb: 0.5 }}>สัญลักษณ์บนแผนที่</Typography>
            <SymbolList symbols={stationSymbols} />
            <Stack spacing={0.5} sx={{ mt: 0.5 }}>
              <Stack direction="row" spacing={0.75} alignItems="center">
                <Box aria-hidden sx={{ width: 21, flexShrink: 0, borderTop: '3px solid #1e88e5' }} />
                <Typography variant="caption">เส้นน้ำเงิน · แนวแม่น้ำ</Typography>
              </Stack>
              <Stack direction="row" spacing={0.75} alignItems="center">
                <Box aria-hidden sx={{ width: 21, height: 12, flexShrink: 0, border: '2px solid #287631', bgcolor: '#64c8ff14' }} />
                <Typography variant="caption">ขอบสีเขียว · พื้นที่โครงการ</Typography>
              </Stack>
            </Stack>
          </Box>
          <Box>
            <Typography component="h3" variant="body2" fontWeight={700} sx={{ mb: 0.5 }}>สีระดับน้ำของสถานีโครงการ</Typography>
            <SymbolList symbols={warningSymbols} />
            <Typography display="block" variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
              หมุดเขียวใช้เป็นค่าเริ่มต้นเมื่อไม่มีค่าระดับน้ำหรือเกณฑ์ของสถานีด้วย
            </Typography>
          </Box>
          <Box>
            <Typography component="h3" variant="body2" fontWeight={700} sx={{ mb: 0.5 }}>วิธีใช้</Typography>
            <Stack component="ul" spacing={0.5} sx={{ m: 0, pl: 2.25, listStyleType: 'disc', color: 'text.secondary' }}>
              <Typography component="li" variant="caption">กดปุ่มชั้นข้อมูลเพื่อแสดงหรือซ่อนหมุด</Typography>
              <Typography component="li" variant="caption">ค้นหาด้วยชื่อหรือรหัสสถานี</Typography>
              <Typography component="li" variant="caption">กดหมุดเพื่อดูค่าล่าสุดและกราฟย้อนหลัง</Typography>
              <Typography component="li" variant="caption">ลากเพื่อเลื่อนแผนที่</Typography>
              <Typography component="li" variant="caption">กด + หรือ − เพื่อซูมเข้าและออก</Typography>
            </Stack>
          </Box>
        </Stack>
      </Paper>
    </Box>
  );
}
