export const CEILING_HEIGHT = 2.5;
export const CELL_AREA = 1; // 1m² per cell
export const CELL_SIZE = 30; // 30px = 1m
export const GRID_SIZE = 30; // Max grid size

// Government Color Palette
export const GOV_COLORS = {
  // Primary Navy
  primary: '#1B2A4A',
  primaryHover: '#2C3E6B',
  primaryLight: '#E8EDF5',

  // Backgrounds
  bgPage: '#F7FAFC',
  bgSurface: '#FFFFFF',
  bgCard: '#FFFFFF',
  bgHover: '#EDF2F7',

  // Borders
  border: '#E2E8F0',
  borderStrong: '#CBD5E0',

  // Text
  textPrimary: '#1A202C',
  textSecondary: '#4A5568',
  textMuted: '#718096',
  textOnPrimary: '#FFFFFF',

  // Accents
  accentRed: '#C53030',      // Errors, critical
  accentRedBg: '#FFF5F5',
  accentRedBorder: '#FC8181',
  warningAmber: '#C05621',   // Warnings
  warningAmberBg: '#FFFAF0',
  warningAmberBorder: '#FBD38D',
  successGreen: '#276749',   // Success
  successGreenBg: '#F0FFF4',
  successGreenBorder: '#9AE6B4',
  infoBlue: '#2B6CB0',       // Info
  infoBlueBg: '#EBF8FF',
  infoBlueBorder: '#90CDF4',

  // Focus
  focus: '#3182CE',
  focusRing: 'rgba(49, 130, 206, 0.4)',

  // Zone Colors (muted for government look)
  zone: {
    sleep: '#3182CE',
    exercise: '#DD6B20',
    hygiene: '#38A169',
    food: '#E53E3E',
    work: '#805AD5',
    medical: '#38B2AC',
    storage: '#718096',
    exit: '#D69E2E',
    void: '#EDF2F7',
    empty: '#E2E8F0',
  },

  // Zone Label Colors (darker for readability on white)
  zoneLabel: {
    sleep: '#2C5282',
    exercise: '#C05621',
    hygiene: '#276749',
    food: '#C53030',
    work: '#6B46C1',
    medical: '#2C7A7B',
    storage: '#4A5568',
    exit: '#B7791F',
    void: '#A0AEC0',
    empty: '#A0AEC0',
  },

  // Zone Icons
  zoneIcon: {
    sleep: '🛏️',
    exercise: '🏋️',
    hygiene: '🚿',
    food: '🍽️',
    work: '💻',
    medical: '🏥',
    storage: '📦',
    exit: '🚪',
    void: '▢',
    empty: '·',
  },
};

export const ZONE_ICONS = GOV_COLORS.zoneIcon;

export const ZONE_LABELS: Record<string, string> = {
  sleep: 'Sleep Quarters',
  exercise: 'Exercise',
  hygiene: 'Hygiene',
  food: 'Food Prep / Dining',
  work: 'Workstations',
  medical: 'Medical Bay',
  storage: 'Storage',
  exit: 'Airlock / Exit',
  void: 'Void',
  empty: 'Empty',
};

export const MISSION_PRESETS = [7, 30, 180, 500] as const;
export type MissionPreset = (typeof MISSION_PRESETS)[number];