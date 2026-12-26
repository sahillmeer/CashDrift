export interface SwatchToken {
  name: string;
  token: string;
  lightHex: string;
  darkHex: string;
  role: string;
}

export const BRAND_SWATCHES: SwatchToken[] = [
  {
    name: 'Indigo Primary',
    token: '--primary',
    lightHex: '#5A54D1',
    darkHex: '#ACA7F9',
    role: 'Primary actions & focus',
  },
  {
    name: 'Teal Secondary',
    token: '--secondary',
    lightHex: '#0E7C86',
    darkHex: '#62CED7',
    role: 'Calm balance & Worth It',
  },
  {
    name: 'Amber Tertiary',
    token: '--tertiary',
    lightHex: '#B85C1E',
    darkHex: '#F2A774',
    role: 'Warm emphasis & Regret',
  },
  {
    name: 'Lavender Container',
    token: '--surface-container',
    lightHex: '#E9E4F6',
    darkHex: '#222035',
    role: 'Tonal layer & chips',
  },
];

export const SURFACE_SWATCHES: SwatchToken[] = [
  {
    name: 'Canvas',
    token: '--bg-canvas',
    lightHex: '#F5F3FA',
    darkHex: '#0D0C14',
    role: 'App background',
  },
  {
    name: 'Lowest',
    token: '--surface-lowest',
    lightHex: '#FFFFFF',
    darkHex: '#151421',
    role: 'Primary resting cards',
  },
  {
    name: 'Low',
    token: '--surface-low',
    lightHex: '#F0EDF7',
    darkHex: '#1B192A',
    role: 'Nested / secondary planes',
  },
  {
    name: 'Container',
    token: '--surface-container',
    lightHex: '#E9E4F6',
    darkHex: '#222035',
    role: 'Default containers',
  },
  {
    name: 'High',
    token: '--surface-high',
    lightHex: '#DFD8EF',
    darkHex: '#2B2842',
    role: 'Active tonal elements',
  },
  {
    name: 'Highest',
    token: '--surface-highest',
    lightHex: '#D4CAE7',
    darkHex: '#353151',
    role: 'Pressed / recessed wells',
  },
];

export const SEMANTIC_SWATCHES: SwatchToken[] = [
  {
    name: 'Worth It',
    token: '--score-worth',
    lightHex: '#0E7C86',
    darkHex: '#64D2C6',
    role: 'Positive satisfaction',
  },
  {
    name: 'Neutral',
    token: '--score-neutral',
    lightHex: '#585470',
    darkHex: '#C4BFD8',
    role: 'Everyday utility',
  },
  {
    name: 'Regret',
    token: '--score-regret',
    lightHex: '#B85C1E',
    darkHex: '#F2A774',
    role: 'Mindful review cue',
  },
  {
    name: 'Danger',
    token: '--status-danger',
    lightHex: '#B93545',
    darkHex: '#F28C98',
    role: 'Destructive actions only',
  },
];
