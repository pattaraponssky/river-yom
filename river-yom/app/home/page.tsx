'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Box, Paper, Stack, Typography, useTheme } from '@mui/material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined';
import CellTowerOutlinedIcon from '@mui/icons-material/CellTowerOutlined';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import QueryStatsOutlinedIcon from '@mui/icons-material/QueryStatsOutlined';
import WaterDropOutlinedIcon from '@mui/icons-material/WaterDropOutlined';
import WaterOutlinedIcon from '@mui/icons-material/WaterOutlined';
import WbCloudyOutlinedIcon from '@mui/icons-material/WbCloudyOutlined';
import { useHydroData } from '@/components/HydroMap/hooks/useHydroData';
import StationWaterAlerts from '../dashboard/components/StationWaterAlerts';
import { overviewCard, waterTone, WaterOverview } from '../waterOverview';
import gatePhoto from '../../public/images/gate/tng.jpg';

const mainLinks = [
  { href: '/dashboard', title: 'ภาพรวมสถานการณ์น้ำ', description: 'แผนที่สถานี ค่าตรวจวัดล่าสุด และแจ้งเตือนระดับน้ำ',
    Icon: DashboardOutlinedIcon, tone: 'blue' },
  { href: '/forecast', title: 'ผลพยากรณ์น้ำ', description: 'แนวโน้มระดับน้ำจากแบบจำลอง HEC-RAS และรูปตัดตามยาวแม่น้ำยม',
    Icon: QueryStatsOutlinedIcon, tone: 'teal' },
] as const;

const stationLinks = [
  { href: '/tele', title: 'สถานีติดตั้งโครงการ', description: 'ระดับน้ำ อัตราการไหล และกล้อง CCTV',
    Icon: CellTowerOutlinedIcon, tone: 'purple' },
  { href: '/flow', title: 'สถานีวัดน้ำท่า', description: 'ระดับน้ำและอัตราการไหลของสถานีกรมชลประทาน',
    Icon: WaterOutlinedIcon, tone: 'blue' },
  { href: '/rain', title: 'สถานีวัดน้ำฝน', description: 'ปริมาณฝนรายวันและฝนสะสม',
    Icon: WbCloudyOutlinedIcon, tone: 'green' },
  { href: '/gate', title: 'ประตูระบายน้ำ', description: 'การเปิดประตู ระดับน้ำเหนือ–ท้าย และอัตราการระบาย',
    Icon: WaterDropOutlinedIcon, tone: 'teal' },
] as const;

const projectLinks = [
  { href: '/schematic', title: 'แผนผังลุ่มน้ำ', description: 'ตำแหน่งสถานีและประตูระบายน้ำตามแนวลำน้ำ',
    Icon: AccountTreeOutlinedIcon, tone: 'blue' },
  { href: '/report', title: 'รายงานสถานการณ์น้ำ', description: 'รายงานประจำวันจากสำนักงานชลประทานที่ 3',
    Icon: AssessmentOutlinedIcon, tone: 'orange' },
  { href: '/aboutus', title: 'เกี่ยวกับโครงการ', description: 'ข้อมูลโครงการและช่องทางติดต่อ',
    Icon: InfoOutlinedIcon, tone: 'slate' },
] as const;

type HomeLink = (typeof mainLinks | typeof stationLinks | typeof projectLinks)[number];

function HomeLinkCard({ item, primary = false }: { item: HomeLink; primary?: boolean }) {
  const { palette } = useTheme();
  const tone = waterTone(item.tone, palette.mode);
  const { Icon } = item;

  return (
    <Paper component={Link} href={item.href} aria-label={item.title} variant="outlined" sx={{
      ...overviewCard, p: primary ? { xs: 1.5, md: 2.25 } : { xs: 1.25, md: 1.5 },
      display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr) auto', alignItems: 'center', gap: { xs: 1, sm: 1.5 },
      color: 'text.primary', bgcolor: primary ? tone.tint : 'background.paper', textDecoration: 'none',
      borderColor: primary ? tone.border : 'divider',
      '&:hover': { borderColor: tone.accent, boxShadow: 1 },
      '&:focus-visible': { outline: '2px solid', outlineColor: tone.accent, outlineOffset: 2 },
    }}>
      <Box sx={{
        display: 'grid', placeItems: 'center', borderRadius: 2,
        width: primary ? { xs: 42, md: 52 } : 38, height: primary ? { xs: 42, md: 52 } : 38,
        bgcolor: primary ? 'background.paper' : tone.tint, color: tone.accent,
      }}>
        <Icon aria-hidden fontSize={primary ? 'medium' : 'small'} />
      </Box>
      <Box>
        <Typography component="h3" sx={{ fontWeight: 700, fontSize: primary ? { xs: '1rem', md: '1.2rem' } : '0.95rem' }}>
          {item.title}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25, lineHeight: 1.55 }}>
          {item.description}
        </Typography>
      </Box>
      <ArrowForwardIcon aria-hidden sx={{ color: tone.accent, fontSize: 19 }} />
    </Paper>
  );
}

function HomeLinkSection({ id, title, items, primary = false }: {
  id: string;
  title: string;
  items: readonly HomeLink[];
  primary?: boolean;
}) {
  return (
    <Box component="section" aria-labelledby={id}>
      <Typography component="h2" id={id} sx={{ fontWeight: 700, fontSize: '1.1rem', mb: 1 }}>
        {title}
      </Typography>
      <Box sx={{
        display: 'grid', gap: { xs: 0.875, sm: 1.25 },
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))',
          ...(items.length === 3 && { lg: 'repeat(3, minmax(0, 1fr))' }) },
      }}>
        {items.map(item => <HomeLinkCard key={item.href} item={item} primary={primary} />)}
      </Box>
    </Box>
  );
}

export default function Home() {
  const stationData = useHydroData();

  return (
    <WaterOverview
      title="ติดตามสถานการณ์น้ำฝั่งขวาแม่น้ำยม"
      description="ระบบติดตามสถานการณ์น้ำระยะไกลอัตโนมัติ สำหรับการบริหารจัดการน้ำในอำเภอบางระกำ จังหวัดพิษณุโลก"
      date={null}
      visual={
        <Box component="figure" sx={{
          position: 'relative', width: { xs: '100%', md: '40%', lg: '38%' }, flexShrink: 0,
          height: { xs: 122, sm: 160, md: 184 }, m: 0, borderRadius: 2, overflow: 'hidden',
        }}>
          <Image src={gatePhoto} fill sizes="(max-width: 899px) 92vw, 38vw"
            alt="ประตูระบายน้ำและพื้นที่เกษตรโดยรอบ" style={{ objectFit: 'cover', objectPosition: 'center 51%' }} />
          <Box component="figcaption" sx={{
            position: 'absolute', insetInline: 0, bottom: 0, px: 1.25, pt: 2.5, pb: 0.75,
            background: 'linear-gradient(transparent, #0c2139df)', color: '#fff',
          }}>
            <Typography variant="caption">ประตูระบายน้ำท่านางงาม</Typography>
          </Box>
        </Box>
      }
    >
      <HomeLinkSection id="home-monitoring" title="ติดตามสถานการณ์" items={mainLinks} primary />
      <StationWaterAlerts data={stationData} />
      <Stack spacing={{ xs: 1.5, md: 2.5 }}>
        <HomeLinkSection id="home-stations" title="ข้อมูลสถานีตรวจวัด" items={stationLinks} />
        <HomeLinkSection id="home-project" title="แผนผัง รายงาน และข้อมูลโครงการ" items={projectLinks} />
      </Stack>
    </WaterOverview>
  );
}
