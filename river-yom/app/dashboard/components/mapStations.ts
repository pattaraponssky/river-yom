import { useEffect } from 'react';
import { alpha, type PaletteMode } from '@mui/material/styles';
import { Path_URL } from '@/lib/utility';
import { TELE_WARN_LEVELS, getWarnLevel } from '@/lib/warnLevels';
import { readingNumber } from '@/components/HydroMap/utils/readingUtils';
import type { StationInfo } from '@/components/HydroMap/hydro';

// Legacy Longdo popup and chart colors, with a higher-contrast shade for text.
const mapColors = {
  blue: { line: '#1e88e5', light: '#1565c0', dark: '#90caf9' },
  red: { line: '#e53935', light: '#c62828', dark: '#ff9d96' },
  green: { line: '#43a047', light: '#2e7d32', dark: '#a5d6a7' },
} as const;

export function mapTone(tone: keyof typeof mapColors, mode: PaletteMode) {
  const color = mapColors[tone];
  return {
    accent: color[mode],
    line: mode === 'light' ? color.line : color.dark,
    tint: alpha(color[mode], mode === 'dark' ? 0.15 : 0.08),
    border: alpha(color[mode], 0.45),
  };
}

export const dryRainMarkerIcon = 'sun_station_icon.png';
export const teleMarkerIcons = {
  normal: 'tele_station_icon_green.png',
  watch: 'tele_station_icon_yellow.png',
  alert: 'tele_station_icon_orange.png',
  crisis: 'tele_station_icon_red.png',
} as const;

export const stationLayers = {
  flow: { label: 'สถานีน้ำท่า', icon: 'flow_station_icon.png' },
  rain: { label: 'สถานีน้ำฝน', icon: 'rain_station_icon.png' },
  gate: { label: 'ประตูระบายน้ำ', icon: 'gate_icon.png' },
  tele: { label: 'สถานีติดตั้งโครงการ', icon: teleMarkerIcons.normal },
} as const;

export type StationLayer = keyof typeof stationLayers;
export type StationSelection = { layer: StationLayer; code: string };
export type StationReading = { sta_code: string; datetime: string } &
  Partial<Record<'wl' | 'discharge' | 'rain_mm' | 'wl_upper' | 'wl_lower', string | number | null>>;

export const markerSelections = new WeakMap<object, StationSelection>();

function markerIcon(layer: StationLayer, code: string, reading?: StationReading) {
  if (layer === 'rain' && !(Number(reading?.rain_mm) > 0)) return dryRainMarkerIcon;
  if (layer === 'tele') {
    const value = readingNumber(reading?.wl);
    const level = getWarnLevel(TELE_WARN_LEVELS, code);
    if (value !== null && level) {
      if (value >= level.crisis) return teleMarkerIcons.crisis;
      if (value >= level.alert) return teleMarkerIcons.alert;
      if (value >= level.watch) return teleMarkerIcons.watch;
    }
  }
  return stationLayers[layer].icon;
}

export function useStationMarkers(
  map: InstanceType<Window['longdo']['Map']> | null,
  layer: StationLayer,
  stations: StationInfo[],
  readings: StationReading[],
  visible: boolean,
) {
  useEffect(() => {
    if (!map || !visible) return;
    const latest = new Map(readings.map(row => [String(row.sta_code), row]));
    const markers = stations.flatMap(station => {
      const lat = readingNumber(station.lat);
      const lon = readingNumber(station.long);
      if (lat === null || lon === null) return [];
      const code = String(station.sta_code);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'dashboard-pin';
      button.dataset.station = `${layer}:${code}`;
      button.setAttribute('aria-label', `${stationLayers[layer].label} ${code} ${station.sta_name ?? ''}`.trim());
      const img = document.createElement('img');
      img.src = `${Path_URL}/images/icons/${markerIcon(layer, code, latest.get(code))}`;
      img.alt = '';
      img.draggable = false;
      const label = document.createElement('span');
      label.textContent = code;
      button.append(img, label);

      const marker = new window.longdo.Marker({ lat, lon }, { icon: { html: button.outerHTML } });
      markerSelections.set(marker, { layer, code });
      map.Overlays.add(marker);
      return [marker];
    });
    return () => markers.forEach(marker => map.Overlays.remove(marker));
  }, [map, layer, stations, readings, visible]);
}
