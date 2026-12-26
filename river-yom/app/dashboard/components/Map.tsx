'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { Alert, Autocomplete, Box, InputAdornment, Paper, Skeleton, Stack, TextField, ToggleButton, Typography, alpha, useTheme } from '@mui/material';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import SearchIcon from '@mui/icons-material/Search';
import { useGeoJsonLoader } from '@/components/HydroMap/hooks/useGeoJsonLoader';
import { useGeoJsonRenderer } from '@/components/HydroMap/hooks/useGeoJsonRenderer';
import type { useHydroData } from '@/components/HydroMap/hooks/useHydroData';
import { useLongdoMap } from '@/components/HydroMap/hooks/useLongdoMap';
import type { HydroMapProps } from '@/components/HydroMap/hydro';

import { overviewMenu, overviewPill } from '../../waterOverview';
import { readingNumber } from '@/components/HydroMap/utils/readingUtils';
import { mapTone, markerSelections, stationLayers, useStationMarkers, type StationLayer, type StationSelection } from './mapStations';
import StationMapLegend from './StationMapLegend';
import StationMapPanel from './StationMapPanel';

import StationWaterAlerts from './StationWaterAlerts';
import RainHistoryTable from './RainHistoryTable';

const layerIds = Object.keys(stationLayers) as StationLayer[];

function stationFromPin(target: EventTarget | null): StationSelection | null {
  const key = target instanceof Element ? target.closest<HTMLElement>('[data-station]')?.dataset.station : null;
  if (!key) return null;
  const separator = key.indexOf(':');
  const layer = layerIds.find(id => id === key.slice(0, separator));
  return layer ? { layer, code: key.slice(separator + 1) } : null;
}

export default function HydroMap({ mapKey, JsonPaths, height, data }: HydroMapProps & {
  data: ReturnType<typeof useHydroData>;
}) {
  const { palette } = useTheme();
  const { map, isReady, hasError, mapContainerRef } = useLongdoMap(mapKey);
  const { jsonDataList } = useGeoJsonLoader(JsonPaths);
  const [layers, setLayers] = useState({ flow: false, rain: false, gate: true, tele: true });
  const [selection, setSelection] = useState<StationSelection | null>(null);
  const panelRef = useRef<HTMLElement>(null);
  const mapBounds = useRef<DOMRectReadOnly | null>(null);
  const pinPress = useRef<{ pointer: number; x: number; y: number; station: StationSelection } | null>(null);

  const syncMapBounds = useCallback(() => {
    const element = mapContainerRef.current;
    if (!map || !element) return;
    const bounds = element.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const previous = mapBounds.current;
    if (previous?.left === bounds.left && previous.top === bounds.top &&
      previous.width === bounds.width && previous.height === bounds.height) return;

    mapBounds.current = bounds;
    map.resize();
  }, [map, mapContainerRef]);

  useEffect(() => {
    const element = mapContainerRef.current;
    if (!map || !element) return;
    syncMapBounds();
    const observer = new ResizeObserver(syncMapBounds);
    observer.observe(element);
    return () => {
      observer.disconnect();
      mapBounds.current = null;
    };
  }, [map, mapContainerRef, syncMapBounds]);

  useGeoJsonRenderer(map, jsonDataList);
  useStationMarkers(map, 'flow', data.flowInfo, data.latestFlowData, layers.flow);
  useStationMarkers(map, 'rain', data.rainInfo, data.latestRainData, layers.rain);
  useStationMarkers(map, 'gate', data.gateInfo, data.latestGateData, layers.gate);
  useStationMarkers(map, 'tele', data.teleInfo, data.latestTeleData, layers.tele);

  useEffect(() => {
    if (!map) return;
    map.location({ lat: 16.750, lon: 100 }, true);
    map.zoom(11, true);
    map.Ui.Mouse.enableWheel(false);
    map.Ui.Fullscreen?.visible(false);
    map.zoomRange({ min: 8, max: 17 });

    const onOverlayClick = (overlay: object) => {
      const station = markerSelections.get(overlay);
      if (!station) return true;
      setSelection(station);
      return false;
    };
    map.Event.bind('overlayClick', onOverlayClick);
    return () => { map.Event.unbind('overlayClick', onOverlayClick); };
  }, [map]);

  useEffect(() => {
    if (!map) return;
    map.enableFilter(palette.mode === 'dark' ? window.longdo.Filter.Dark : window.longdo.Filter.Light);
  }, [map, palette.mode]);

  useEffect(() => {
    if (!selection || !window.matchMedia('(max-width: 899.95px)').matches) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    panelRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }, [selection]);

  const stationData = {
    flow: { info: data.flowInfo, latest: data.latestFlowData },
    rain: { info: data.rainInfo, latest: data.latestRainData },
    gate: { info: data.gateInfo, latest: data.latestGateData },
    tele: { info: data.teleInfo, latest: data.latestTeleData },
  };
  const { flowInfo, rainInfo, gateInfo, teleInfo } = data;
  const stationOptions = useMemo(() => {
    const stationsByLayer = { flow: flowInfo, rain: rainInfo, gate: gateInfo, tele: teleInfo };
    return layerIds.flatMap(layer => stationsByLayer[layer].map(row => ({
      layer,
      code: String(row.sta_code),
      name: row.sta_name?.trim() || row.name?.trim(),
    })));
  }, [flowInfo, rainInfo, gateInfo, teleInfo]);
  const searchSelection = stationOptions.find(option => option.layer === selection?.layer && option.code === selection.code) ?? null;
  const selectedData = selection && stationData[selection.layer];
  const station = selectedData?.info.find(row => String(row.sta_code) === selection?.code);
  const latest = selectedData?.latest.find(row => String(row.sta_code) === selection?.code);
  const desktopHeight = height ?? 'max(36rem, 72svh)';
  const blue = mapTone('blue', palette.mode);
  const stationCodeTone = mapTone('green', palette.mode);

  function openStationFromList(selection: StationSelection) {
    const metadata = stationData[selection.layer].info.find(row => String(row.sta_code) === selection.code);
    const latitude = readingNumber(metadata?.lat);
    const longitude = readingNumber(metadata?.long);
    setLayers(current => ({ ...current, [selection.layer]: true }));
    setSelection(selection);
    if (map && latitude !== null && longitude !== null) map.location({ lat: latitude, lon: longitude });
    if (panelRef.current) panelRef.current.scrollTop = 0;
  }

  // Longdo can consume the click that follows a touch gesture.
  function startPinPress(event: PointerEvent<HTMLDivElement>) {
    // Layout shifts and scrolling can move the map without triggering ResizeObserver.
    syncMapBounds();
    const pin = stationFromPin(event.target);
    pinPress.current = pin && event.isPrimary && event.button === 0
      ? { pointer: event.pointerId, x: event.clientX, y: event.clientY, station: pin }
      : null;
  }

  function finishPinPress(event: PointerEvent<HTMLDivElement>) {
    const start = pinPress.current;
    pinPress.current = null;
    if (start?.pointer === event.pointerId && Math.hypot(event.clientX - start.x, event.clientY - start.y) <= 10) {
      setSelection(start.station);
    }
  }

  return (
    <Paper component="section" variant="outlined" aria-labelledby="station-map-title"
      sx={{ borderRadius: 3, overflow: 'hidden', minWidth: 0 }}>
      <Stack spacing={1.25} sx={{ p: { xs: 1.5, md: 2 }, borderBottom: 1, borderColor: 'divider' }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Box sx={{ display: 'grid', placeItems: 'center', width: 38, height: 38, flexShrink: 0, borderRadius: 2,
            bgcolor: blue.tint, color: blue.accent }}>
            <LayersOutlinedIcon aria-hidden fontSize="small" />
          </Box>
          <Box>
            <Typography component="h2" id="station-map-title" fontWeight={700}>แผนที่สถานีตรวจวัด</Typography>
            <Typography variant="caption" color="text.secondary">เลือกชั้นข้อมูลและกดหมุดเพื่อดูรายละเอียด</Typography>
          </Box>
        </Stack>
        <Box role="group" aria-label="ค้นหาและเลือกชั้นข้อมูลบนแผนที่" sx={{ ...overviewMenu, alignItems: 'center' }}>
          <Autocomplete
            id="station-map-search"
            size="small"
            sx={{
              flex: { xs: '1 1 145px', sm: '0 1 240px' },
              minWidth: { xs: 'min(145px, 100%)', sm: 180 },
              '& .MuiOutlinedInput-root': { borderRadius: '999px' },
            }}
            options={stationOptions}
            value={searchSelection}
            getOptionKey={option => `${option.layer}:${option.code}`}
            getOptionLabel={option => option.name ? `${option.name} (${option.code})` : option.code}
            isOptionEqualToValue={(option, value) => option.layer === value.layer && option.code === value.code}
            onChange={(_, option) => {
              if (option) openStationFromList({ layer: option.layer, code: option.code });
              else setSelection(null);
            }}
            blurOnSelect
            clearText="ล้างการค้นหา"
            openText="เปิดรายการสถานี"
            closeText="ปิดรายการสถานี"
            noOptionsText="ไม่พบสถานี"
            renderOption={(props, option) => {
              const { key, ...optionProps } = props;
              return (
                <Box component="li" key={key} {...optionProps}>
                  <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                    <Typography variant="body2">{option.name || option.code}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {option.name && `${option.code} · `}{stationLayers[option.layer].label}
                    </Typography>
                  </Box>
                </Box>
              );
            }}
            renderInput={params => (
              <TextField
                {...params}
                label="ค้นหาสถานี"
                placeholder="ชื่อหรือรหัสสถานี"
                slotProps={{
                  input: {
                    ...params.InputProps,
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon fontSize="small" aria-hidden />
                      </InputAdornment>
                    ),
                  },
                  htmlInput: params.inputProps,
                }}
              />
            )}
          />
          {layerIds.map(id => {
            const { label } = stationLayers[id];
            return (
              <ToggleButton key={id} value={id} aria-label={label} selected={layers[id]} onChange={() => {
                setLayers(current => ({ ...current, [id]: !current[id] }));
                if (selection?.layer === id) setSelection(null);
              }} sx={{
                ...overviewPill, minWidth: 0, gap: 0.5, textAlign: 'start', justifyContent: 'space-between',
                lineHeight: 1.35, fontSize: { xs: '0.75rem', sm: '0.85rem' },
                '&.Mui-selected, &.Mui-selected:hover': {
                  bgcolor: blue.accent, borderColor: blue.accent, color: palette.mode === 'dark' ? '#142132' : '#fff',
                },
              }}>
                {label}
                <Box component="span" aria-hidden sx={{ flexShrink: 0, px: 0.6, py: 0.25, borderRadius: 999,
                  bgcolor: layers[id] ? '#ffffff35' : 'action.selected', fontSize: '0.68rem' }}>
                  {layers[id] ? 'เปิด' : 'ปิด'}
                </Box>
              </ToggleButton>
            );
          })}
        </Box>
      </Stack>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(310px, 32%)' } }}>
        <Box aria-busy={!isReady && !hasError} sx={{ position: 'relative', isolation: 'isolate', minWidth: 0,
          height: { xs: height ?? 'clamp(23rem, 60svh, 32rem)', md: desktopHeight }, bgcolor: 'action.hover' }}>
          <Box ref={mapContainerRef} onPointerDownCapture={startPinPress} onPointerUpCapture={finishPinPress}
            onPointerCancelCapture={() => { pinPress.current = null; }}
            onClickCapture={event => {
              const pin = stationFromPin(event.target);
              if (pin) setSelection(pin);
            }}
            sx={{
              width: '100%', height: '100%', isolation: 'isolate',
              '& .dashboard-pin': {
                display: 'grid', justifyItems: 'center', gap: '2px', p: 0, minWidth: 42, cursor: 'pointer',
                border: 0, bgcolor: 'transparent', color: '#15243d',
              },
              '& .dashboard-pin img': { width: 26, height: 26, pointerEvents: 'none' },
              '& .dashboard-pin span': {
                border: `1px solid ${stationCodeTone.border}`, borderRadius: '5px', px: 0.6,
                bgcolor: 'background.paper', color: stationCodeTone.accent, fontSize: 11, fontWeight: 700,
                whiteSpace: 'nowrap', pointerEvents: 'none',
              },
              ...(selection && {
                [`& [data-station="${CSS.escape(`${selection.layer}:${selection.code}`)}"] img`]: {
                  borderRadius: '50%', outline: `3px solid ${blue.accent}`, outlineOffset: 2, bgcolor: '#fff',
                },
              }),
            }}
          />
          {!isReady && (
            <Box sx={{ position: 'absolute', inset: 0 }}>
              {hasError ? <Alert severity="warning">โหลดแผนที่ไม่สำเร็จ</Alert> : (
                <Skeleton variant="rectangular" width="100%" height="100%" aria-label="กำลังโหลดแผนที่" />
              )}
            </Box>
          )}
          {isReady && <StationMapLegend />}
        </Box>
        <Box component="aside" id="map-station-details" ref={panelRef} aria-label="รายละเอียดสถานีบนแผนที่"
          sx={theme => ({
            p: { xs: 1.5, md: 2 }, minWidth: 0, scrollMarginTop: '76px', height: { md: desktopHeight },
            overflowY: { md: 'auto' }, borderTop: { xs: 1, md: 0 }, borderLeft: { md: 1 }, borderColor: 'divider',
            background: `linear-gradient(180deg, ${alpha(theme.palette.info.main, 0.1)} 0%, ${alpha(theme.palette.info.main, 0.02)} 45%, ${theme.palette.background.paper} 100%)`,
          })}>
          <Stack spacing={1.25}>
            {selection && (station || latest) ? (
              <StationMapPanel key={`${selection.layer}:${selection.code}`}
                station={station ?? { sta_code: selection.code, sta_name: selection.code, district: '', province: '' }}
                layer={selection.layer} latest={latest} onClose={() => setSelection(null)} />
            ) : (
              <>
                <StationWaterAlerts data={data} inMapPanel onSelectStation={openStationFromList} />
                <Typography variant="body2" color="text.secondary">กดชื่อสถานีหรือหมุดบนแผนที่เพื่อดูค่าตรวจวัดและกราฟย้อนหลัง</Typography>
              </>
            )}
            <RainHistoryTable rainStations={data.rainInfo} teleStations={data.teleInfo} />
          </Stack>
        </Box>
      </Box>
    </Paper>
  );
}
