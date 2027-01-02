// ─── Chronicle wallpapers ─────────────────────────────────────────────────────
// Preset wallpapers are cropped copies of Windows default wallpapers, stored in
// assets/wallpapers. The "atmosphere" option uses no image (the built-in
// gradient backdrop is shown).
export interface WallpaperPreset {
  id:     string;
  label:  string;
  /** Image module. Missing for the "atmosphere" gradient option. */
  source?: number;
}

export const WALLPAPERS: WallpaperPreset[] = [
  { id: 'atmosphere', label: 'Atmosphere' },
  { id: 'lakeshore',  label: 'Lakeshore',  source: require('../../assets/wallpapers/lakeshore.jpg') },
  { id: 'highland',   label: 'Highland',   source: require('../../assets/wallpapers/highland.jpg') },
  { id: 'eclipse',    label: 'Eclipse',    source: require('../../assets/wallpapers/eclipse.jpg') },
  { id: 'aurora',     label: 'Aurora',     source: require('../../assets/wallpapers/aurora.jpg') },
  { id: 'midnight',   label: 'Midnight',   source: require('../../assets/wallpapers/midnight.jpg') },
  { id: 'ribbon',     label: 'Ribbon',     source: require('../../assets/wallpapers/ribbon.jpg') },
];

export const CUSTOM_WALLPAPER_ID = 'custom';

export function wallpaperById(id: string): WallpaperPreset | undefined {
  return WALLPAPERS.find((w) => w.id === id);
}
