/**
 * CashDrift theme registry — the single source of truth for colour.
 * Lagoon light values are byte-identical to the Phase 1B prototype so the
 * default appearance is unchanged. heroGrad uses {primary}/{secondary}/
 * {green} placeholders, substituted at apply time so accent overrides
 * recolour the gradient too.
 */

export type ThemeMode = "light" | "dark";
export type CategoryKey = "food" | "shopping" | "transport" | "home" | "leisure" | "income";

export interface ThemeTokens {
  bg: string;
  surface: string;
  surfaceLow: string;
  surfaceContainer: string;
  surfaceHigh: string;
  ink: string;
  inkMuted: string;
  outline: string;
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  accentTeal: string;
  accentAmber: string;
  accentGreen: string;
  accentCoral: string;
  accentBlue: string;
  accentRose: string;
  accentViolet: string;
  accentVioletLight: string;
  heroIn: string;
  heroOut: string;
  heroGrad: string;
  heroPrimary: string;
  heroSecondary: string;
  heroGreen: string;
  heroBlobB: string;
  blob1a: string;
  blob1b: string;
  blob2a: string;
  blob2b: string;
  blob3a: string;
  blob3b: string;
}

export interface ThemeDef {
  id: string;
  label: string;
  description: string;
  modes: Record<ThemeMode, ThemeTokens>;
  categories: Record<CategoryKey, string>;
  swatches: [string, string, string];
}

const LAGOON: ThemeDef = {
  id: "lagoon",
  label: "Lagoon",
  description: "Indigo-teal currents on lilac",
  swatches: ["#5A54D1", "#0E7C86", "#B85C1E"],
  categories: {
    food: "#E89B1C",
    shopping: "#D6567C",
    transport: "#2E7CD6",
    home: "#7C5CD6",
    leisure: "#159A8C",
    income: "#2E9E63",
  },
  modes: {
    light: {
      bg: "#e9e4f6", surface: "#f4f1fc", surfaceLow: "#e4def4",
      surfaceContainer: "#d9d0f0", surfaceHigh: "#cfc3e9",
      ink: "#211d33", inkMuted: "#5c5675", outline: "#8b85a6",
      primary: "#5a54d1", onPrimary: "#ffffff",
      primaryContainer: "#c7c3ff", onPrimaryContainer: "#1b1660",
      accentTeal: "#0e7c86", accentAmber: "#b85c1e", accentGreen: "#2e9e63",
      accentCoral: "#e4572e", accentBlue: "#2e7cd6", accentRose: "#d6567c",
      accentViolet: "#7c5cd6", accentVioletLight: "#b18cff",
      heroIn: "#c9ffe4", heroOut: "#ffe3d3",
      heroGrad: "linear-gradient(135deg, {primary} 0%, {secondary} 58%, {green} 115%)",
      heroPrimary: "#5a54d1", heroSecondary: "#0e7c86", heroGreen: "#2e9e63",
      heroBlobB: "rgba(255, 217, 176, 0.22)",
      blob1a: "#a5f3e8", blob1b: "#5a54d1",
      blob2a: "#ffd9b0", blob2b: "#e4572e",
      blob3a: "#ffc7dd", blob3b: "#d6567c",
    },
    dark: {
      bg: "#17142b", surface: "#221c40", surfaceLow: "#1d1936",
      surfaceContainer: "#2e2654", surfaceHigh: "#3c3268",
      ink: "#ede9ff", inkMuted: "#a79fc7", outline: "#76709e",
      primary: "#b9b4ff", onPrimary: "#1b1660",
      primaryContainer: "#4a44a8", onPrimaryContainer: "#e2e0ff",
      accentTeal: "#6adfe8", accentAmber: "#ffb877", accentGreen: "#5ed598",
      accentCoral: "#ff9e73", accentBlue: "#8ab4ff", accentRose: "#f29dc0",
      accentViolet: "#b9a8ff", accentVioletLight: "#d6ccff",
      heroIn: "#c9ffe4", heroOut: "#ffe3d3",
      heroGrad: "linear-gradient(135deg, {primary} 0%, {secondary} 58%, {green} 115%)",
      heroPrimary: "#4a44a8", heroSecondary: "#0e7c86", heroGreen: "#1e7a4c",
      heroBlobB: "rgba(255, 217, 176, 0.22)",
      blob1a: "#2dd4bf", blob1b: "#5a54d1",
      blob2a: "#ffb877", blob2b: "#c2521e",
      blob3a: "#f29dc0", blob3b: "#a63d63",
    },
  },
};

const DAWN: ThemeDef = {
  id: "dawn",
  label: "Dawn",
  description: "Warm sand and burnt orange",
  swatches: ["#A33B20", "#177E89", "#C2691D"],
  categories: {
    food: "#D98A16", shopping: "#C2507C", transport: "#3D7EA6",
    home: "#8A5EA8", leisure: "#2E7D6B", income: "#5C8A3C",
  },
  modes: {
    light: {
      bg: "#f7ede3", surface: "#fbf1e6", surfaceLow: "#f1dfce",
      surfaceContainer: "#ead2b8", surfaceHigh: "#dec09e",
      ink: "#34231b", inkMuted: "#7a5f4d", outline: "#b08d72",
      primary: "#a33b20", onPrimary: "#ffffff",
      primaryContainer: "#ffd9c4", onPrimaryContainer: "#521e07",
      accentTeal: "#177e89", accentAmber: "#c2691d", accentGreen: "#5c8a3c",
      accentCoral: "#d9512c", accentBlue: "#3d7ea6", accentRose: "#c2507c",
      accentViolet: "#8a5ea8", accentVioletLight: "#c39bd8",
      heroIn: "#ffe9c9", heroOut: "#ffd9c4",
      heroGrad: "linear-gradient(135deg, {primary} 0%, {secondary} 58%, {green} 118%)",
      heroPrimary: "#a33b20", heroSecondary: "#177e89", heroGreen: "#5c8a3c",
      heroBlobB: "rgba(255, 233, 201, 0.22)",
      blob1a: "#ffd9a8", blob1b: "#a33b20",
      blob2a: "#ffe3c2", blob2b: "#c2691d",
      blob3a: "#f6c6d9", blob3b: "#c2507c",
    },
    dark: {
      bg: "#271a13", surface: "#38251b", surfaceLow: "#2e1f17",
      surfaceContainer: "#473126", surfaceHigh: "#573d2e",
      ink: "#f7e8dc", inkMuted: "#c4a58e", outline: "#9a7a5f",
      primary: "#ffb59d", onPrimary: "#5c2108",
      primaryContainer: "#7a3418", onPrimaryContainer: "#ffdccb",
      accentTeal: "#63c7d2", accentAmber: "#ffb877", accentGreen: "#9ccc65",
      accentCoral: "#ff9e73", accentBlue: "#8ab4ff", accentRose: "#f29dc0",
      accentViolet: "#c8a2e0", accentVioletLight: "#e2c8f2",
      heroIn: "#ffe9c9", heroOut: "#ffd9c4",
      heroGrad: "linear-gradient(135deg, {primary} 0%, {secondary} 62%, {green} 120%)",
      heroPrimary: "#7a3418", heroSecondary: "#177e89", heroGreen: "#5c8a3c",
      heroBlobB: "rgba(255, 233, 201, 0.22)",
      blob1a: "#ffb877", blob1b: "#a33b20",
      blob2a: "#ffd9a8", blob2b: "#c2691d",
      blob3a: "#f29dc0", blob3b: "#8e3a5c",
    },
  },
};

const FOREST: ThemeDef = {
  id: "forest",
  label: "Forest",
  description: "Deep greens, calm light",
  swatches: ["#1E7A4C", "#12808A", "#B4761B"],
  categories: {
    food: "#D98A16", shopping: "#CE5B7E", transport: "#2E7CD6",
    home: "#6D6AD0", leisure: "#12808A", income: "#2E9E63",
  },
  modes: {
    light: {
      bg: "#e2efe5", surface: "#edf6ee", surfaceLow: "#d4e8d8",
      surfaceContainer: "#bedfc6", surfaceHigh: "#a5cdb0",
      ink: "#16301f", inkMuted: "#4e6b58", outline: "#84a892",
      primary: "#1e7a4c", onPrimary: "#ffffff",
      primaryContainer: "#a9eac3", onPrimaryContainer: "#06301a",
      accentTeal: "#12808a", accentAmber: "#b4761b", accentGreen: "#2e9e63",
      accentCoral: "#de6b3a", accentBlue: "#2e7cd6", accentRose: "#ce5b7e",
      accentViolet: "#6d6ad0", accentVioletLight: "#a6a2ec",
      heroIn: "#d2ffe2", heroOut: "#ffe3c9",
      heroGrad: "linear-gradient(135deg, {primary} 0%, {secondary} 58%, {green} 115%)",
      heroPrimary: "#1e7a4c", heroSecondary: "#12808a", heroGreen: "#2e9e63",
      heroBlobB: "rgba(255, 227, 201, 0.22)",
      blob1a: "#a9eac3", blob1b: "#1e7a4c",
      blob2a: "#ffe3c2", blob2b: "#b4761b",
      blob3a: "#c9f0e8", blob3b: "#12808a",
    },
    dark: {
      bg: "#12211a", surface: "#1b2f24", surfaceLow: "#162a20",
      surfaceContainer: "#243d2e", surfaceHigh: "#2f4e3a",
      ink: "#e4f4e8", inkMuted: "#9db8a6", outline: "#6e8f7c",
      primary: "#7fd6a4", onPrimary: "#07331b",
      primaryContainer: "#14532f", onPrimaryContainer: "#cfffe0",
      accentTeal: "#63d2d8", accentAmber: "#ffb85c", accentGreen: "#5ed598",
      accentCoral: "#ff9e73", accentBlue: "#7fb8f0", accentRose: "#f29bb4",
      accentViolet: "#b3b0ff", accentVioletLight: "#d8d5ff",
      heroIn: "#d2ffe2", heroOut: "#ffe3c9",
      heroGrad: "linear-gradient(135deg, {primary} 0%, {secondary} 58%, {green} 115%)",
      heroPrimary: "#14532f", heroSecondary: "#0e7c86", heroGreen: "#1e7a4c",
      heroBlobB: "rgba(255, 227, 201, 0.22)",
      blob1a: "#5ed598", blob1b: "#1e7a4c",
      blob2a: "#ffb85c", blob2b: "#8a5a12",
      blob3a: "#63d2d8", blob3b: "#0e5a63",
    },
  },
};

const MIDNIGHT: ThemeDef = {
  id: "midnight",
  label: "Midnight Aurora",
  description: "Indigo night, electric accents",
  swatches: ["#4A4E9E", "#0F7E8C", "#B85C1E"],
  categories: {
    food: "#E89B1C", shopping: "#C95B8F", transport: "#3A6FD8",
    home: "#6A5ACD", leisure: "#0F8A7C", income: "#2E9E63",
  },
  modes: {
    light: {
      bg: "#e7e5f2", surface: "#f0eff7", surfaceLow: "#dcd9ec",
      surfaceContainer: "#cbc7e2", surfaceHigh: "#b4afd0",
      ink: "#1d1b2e", inkMuted: "#5a5775", outline: "#8e8aac",
      primary: "#4a4e9e", onPrimary: "#ffffff",
      primaryContainer: "#c5c8ff", onPrimaryContainer: "#14164a",
      accentTeal: "#0f7e8c", accentAmber: "#b85c1e", accentGreen: "#2e9e63",
      accentCoral: "#e4572e", accentBlue: "#3a6fd8", accentRose: "#c95b8f",
      accentViolet: "#6a5acd", accentVioletLight: "#b3a8f2",
      heroIn: "#d6e4ff", heroOut: "#ffe0cf",
      heroGrad: "linear-gradient(135deg, {primary} 0%, {secondary} 60%, {green} 118%)",
      heroPrimary: "#4a4e9e", heroSecondary: "#0f7e8c", heroGreen: "#2e9e63",
      heroBlobB: "rgba(255, 224, 207, 0.22)",
      blob1a: "#bfe8ff", blob1b: "#4a4e9e",
      blob2a: "#ffd9b0", blob2b: "#e4572e",
      blob3a: "#dcc8ff", blob3b: "#6a5acd",
    },
    dark: {
      bg: "#10101f", surface: "#1b1b30", surfaceLow: "#151528",
      surfaceContainer: "#262644", surfaceHigh: "#33325c",
      ink: "#eceaff", inkMuted: "#a3a1c4", outline: "#76739e",
      primary: "#a5a8ff", onPrimary: "#1b1c5c",
      primaryContainer: "#343873", onPrimaryContainer: "#e2e4ff",
      accentTeal: "#63d8e2", accentAmber: "#ffb877", accentGreen: "#5ed598",
      accentCoral: "#ff9e73", accentBlue: "#8ab4ff", accentRose: "#f29dc0",
      accentViolet: "#b9a8ff", accentVioletLight: "#dcd2ff",
      heroIn: "#d6e4ff", heroOut: "#ffe0cf",
      heroGrad: "linear-gradient(135deg, {primary} 0%, {secondary} 62%, {green} 120%)",
      heroPrimary: "#343873", heroSecondary: "#0e7c86", heroGreen: "#4a3fa0",
      heroBlobB: "rgba(255, 224, 207, 0.22)",
      blob1a: "#63d8e2", blob1b: "#343873",
      blob2a: "#ffb877", blob2b: "#b85c1e",
      blob3a: "#b9a8ff", blob3b: "#4a3fa0",
    },
  },
};

const OCEAN: ThemeDef = {
  id: "ocean",
  label: "Ocean Tide",
  description: "Ocean blue and turquoise, fresh as sea-glass",
  swatches: ["#0B6E8C", "#0FA3A3", "#E8971C"],
  categories: {
    food: "#E8971C", shopping: "#D65B8C", transport: "#2E6FD6",
    home: "#5B6FD6", leisure: "#159A8C", income: "#1F9D74",
  },
  modes: {
    light: {
      bg: "#DFF2F4", surface: "#EFFAFA", surfaceLow: "#D2EEF1",
      surfaceContainer: "#BBE3E9", surfaceHigh: "#9FD3DD",
      ink: "#0C2E3A", inkMuted: "#44697A", outline: "#7AA9B5",
      primary: "#0B6E8C", onPrimary: "#FFFFFF",
      primaryContainer: "#B8E6F0", onPrimaryContainer: "#06384A",
      accentTeal: "#0FA3A3", accentAmber: "#D98A16", accentGreen: "#1F9D74",
      accentCoral: "#E86A5A", accentBlue: "#2E6FD6", accentRose: "#D65B8C",
      accentViolet: "#5B6FD6", accentVioletLight: "#93A5EC",
      heroIn: "#D2FFF0", heroOut: "#FFE3D3",
      heroGrad: "linear-gradient(135deg, {primary} 0%, {secondary} 58%, {green} 115%)",
      heroPrimary: "#0B6E8C", heroSecondary: "#0FA3A3", heroGreen: "#1E8A5A",
      heroBlobB: "rgba(255, 227, 201, 0.22)",
      blob1a: "#9FF3E4", blob1b: "#0B6E8C",
      blob2a: "#FFE3B8", blob2b: "#D98A16",
      blob3a: "#BFE8FF", blob3b: "#2E6FD6",
    },
    dark: {
      bg: "#0B2531", surface: "#123243", surfaceLow: "#0F2C3B",
      surfaceContainer: "#1B4256", surfaceHigh: "#265670",
      ink: "#E2F6FA", inkMuted: "#93BCCA", outline: "#6E97A8",
      primary: "#5CD6E8", onPrimary: "#06333F",
      primaryContainer: "#0E5A74", onPrimaryContainer: "#C9F2FF",
      accentTeal: "#2DD4BF", accentAmber: "#FFB84D", accentGreen: "#5ED598",
      accentCoral: "#FF9E8A", accentBlue: "#8AB4FF", accentRose: "#F49BC0",
      accentViolet: "#A5B4FF", accentVioletLight: "#CCD4FF",
      heroIn: "#D2FFF0", heroOut: "#FFE3D3",
      heroGrad: "linear-gradient(135deg, {primary} 0%, {secondary} 58%, {green} 115%)",
      heroPrimary: "#083B54", heroSecondary: "#0E7C86", heroGreen: "#1F9D74",
      heroBlobB: "rgba(255, 227, 201, 0.22)",
      blob1a: "#2DD4BF", blob1b: "#0E5A74",
      blob2a: "#FFB84D", blob2b: "#8A5A12",
      blob3a: "#8AB4FF", blob3b: "#1D4E9E",
    },
  },
};

const CORAL: ThemeDef = {
  id: "coral",
  label: "Coral Bloom",
  description: "Coral, salmon and warm pink in full bloom",
  swatches: ["#DC4B39", "#E86A92", "#F2A03D"],
  categories: {
    food: "#E8971C", shopping: "#D6507C", transport: "#3D6FD8",
    home: "#8A5EA8", leisure: "#2E9E7C", income: "#4C8A3C",
  },
  modes: {
    light: {
      bg: "#FDECEA", surface: "#FFF5F2", surfaceLow: "#FADFD9",
      surfaceContainer: "#F6CFC6", surfaceHigh: "#F0BBAE",
      ink: "#3D1E1B", inkMuted: "#8A5A54", outline: "#C08A80",
      primary: "#BC3A28", onPrimary: "#FFFFFF",
      primaryContainer: "#FFD9CF", onPrimaryContainer: "#5C1305",
      accentTeal: "#17808C", accentAmber: "#D98A2B", accentGreen: "#4C8A3C",
      accentCoral: "#DC4B39", accentBlue: "#3D6FD8", accentRose: "#D6507C",
      accentViolet: "#8A5EA8", accentVioletLight: "#C39BD8",
      heroIn: "#FFE9C9", heroOut: "#FFE0D6",
      heroGrad: "linear-gradient(135deg, {primary} 0%, {secondary} 58%, {green} 115%)",
      heroPrimary: "#DC4B39", heroSecondary: "#E86A92", heroGreen: "#BE6E14",
      heroBlobB: "rgba(255, 233, 201, 0.25)",
      blob1a: "#FFC7B8", blob1b: "#DC4B39",
      blob2a: "#FFE3B8", blob2b: "#D98A2B",
      blob3a: "#F6C6D9", blob3b: "#D6507C",
    },
    dark: {
      bg: "#33191D", surface: "#472027", surfaceLow: "#3A1C21",
      surfaceContainer: "#592E36", surfaceHigh: "#6E3B45",
      ink: "#FDEEEA", inkMuted: "#CE9A94", outline: "#A86E68",
      primary: "#FF9E8A", onPrimary: "#571E10",
      primaryContainer: "#7A2E22", onPrimaryContainer: "#FFDFD6",
      accentTeal: "#63C7D2", accentAmber: "#FFB84D", accentGreen: "#8ED081",
      accentCoral: "#FF8A70", accentBlue: "#8AB4FF", accentRose: "#F49BC0",
      accentViolet: "#C8A2E0", accentVioletLight: "#E2C8F2",
      heroIn: "#FFE9C9", heroOut: "#FFE0D6",
      heroGrad: "linear-gradient(135deg, {primary} 0%, {secondary} 58%, {green} 115%)",
      heroPrimary: "#8A2A20", heroSecondary: "#A63D63", heroGreen: "#C2691D",
      heroBlobB: "rgba(255, 233, 201, 0.22)",
      blob1a: "#FF9E8A", blob1b: "#7A2E22",
      blob2a: "#FFB84D", blob2b: "#8A5A12",
      blob3a: "#F49BC0", blob3b: "#8E3A5C",
    },
  },
};

const GOLDEN: ThemeDef = {
  id: "golden",
  label: "Golden Hour",
  description: "Saffron, honey and warm evening light",
  swatches: ["#9A6100", "#D99A16", "#B85C1E"],
  categories: {
    food: "#D98A16", shopping: "#C2507C", transport: "#3D7EA6",
    home: "#7C5CD6", leisure: "#6B8A2E", income: "#4C8A3C",
  },
  modes: {
    light: {
      bg: "#FBF0DC", surface: "#FFF8EC", surfaceLow: "#F6E5C3",
      surfaceContainer: "#EFDAAC", surfaceHigh: "#E5C98C",
      ink: "#3A2A0E", inkMuted: "#7D6540", outline: "#B08D5F",
      primary: "#855400", onPrimary: "#FFFFFF",
      primaryContainer: "#FFE1A8", onPrimaryContainer: "#4A3200",
      accentTeal: "#17808C", accentAmber: "#C47F17", accentGreen: "#6B8A2E",
      accentCoral: "#D95F33", accentBlue: "#3D7EA6", accentRose: "#C2507C",
      accentViolet: "#7C5CD6", accentVioletLight: "#B3A8F2",
      heroIn: "#FFF3D6", heroOut: "#FFE3C9",
      heroGrad: "linear-gradient(135deg, {primary} 0%, {secondary} 58%, {green} 115%)",
      heroPrimary: "#9A6100", heroSecondary: "#AD7A12", heroGreen: "#B85C1E",
      heroBlobB: "rgba(255, 244, 214, 0.28)",
      blob1a: "#FFE29A", blob1b: "#C47F17",
      blob2a: "#FFD9B0", blob2b: "#B85C1E",
      blob3a: "#FFF0C9", blob3b: "#D99A16",
    },
    dark: {
      bg: "#2B1E08", surface: "#3D2C10", surfaceLow: "#332610",
      surfaceContainer: "#513A16", surfaceHigh: "#684A1E",
      ink: "#FFF3DC", inkMuted: "#D6B98A", outline: "#A8885A",
      primary: "#FFC84D", onPrimary: "#4A3200",
      primaryContainer: "#7A5A10", onPrimaryContainer: "#FFE9B8",
      accentTeal: "#63C7D2", accentAmber: "#E8AA3C", accentGreen: "#A8D46B",
      accentCoral: "#FF9E73", accentBlue: "#8AB4FF", accentRose: "#F49BC0",
      accentViolet: "#B3A8F2", accentVioletLight: "#DCD2FF",
      heroIn: "#FFF3D6", heroOut: "#FFE3C9",
      heroGrad: "linear-gradient(135deg, {primary} 0%, {secondary} 58%, {green} 115%)",
      heroPrimary: "#7A5200", heroSecondary: "#B57E14", heroGreen: "#8A4A12",
      heroBlobB: "rgba(255, 244, 214, 0.22)",
      blob1a: "#FFC84D", blob1b: "#7A5200",
      blob2a: "#FFB84D", blob2b: "#8A5A12",
      blob3a: "#FFE29A", blob3b: "#B57E14",
    },
  },
};

const BERRY: ThemeDef = {
  id: "berry",
  label: "Berry Velvet",
  description: "Raspberry, magenta and plum — rich and elegant",
  swatches: ["#9E2A6B", "#C13B8F", "#6D4BA6"],
  categories: {
    food: "#E8971C", shopping: "#C13B8F", transport: "#5B6FD6",
    home: "#6D4BA6", leisure: "#17808C", income: "#4C8A3C",
  },
  modes: {
    light: {
      bg: "#F6E8F2", surface: "#FCF1F9", surfaceLow: "#F3D9EC",
      surfaceContainer: "#EAC2DE", surfaceHigh: "#D9A3CC",
      ink: "#33102A", inkMuted: "#7A4A6E", outline: "#B57FA8",
      primary: "#9E2A6B", onPrimary: "#FFFFFF",
      primaryContainer: "#FFC9E3", onPrimaryContainer: "#4A0E32",
      accentTeal: "#17808C", accentAmber: "#D98A2B", accentGreen: "#4C8A3C",
      accentCoral: "#E4572E", accentBlue: "#5B6FD6", accentRose: "#C13B8F",
      accentViolet: "#6D4BA6", accentVioletLight: "#B79CFF",
      heroIn: "#FFE0F0", heroOut: "#FFE3D3",
      heroGrad: "linear-gradient(135deg, {primary} 0%, {secondary} 58%, {green} 115%)",
      heroPrimary: "#9E2A6B", heroSecondary: "#C13B8F", heroGreen: "#6D4BA6",
      heroBlobB: "rgba(255, 224, 207, 0.22)",
      blob1a: "#F6A8D8", blob1b: "#9E2A6B",
      blob2a: "#FFD9B0", blob2b: "#D98A2B",
      blob3a: "#D8C8FF", blob3b: "#6D4BA6",
    },
    dark: {
      bg: "#2A1023", surface: "#3A1730", surfaceLow: "#311426",
      surfaceContainer: "#4C1F40", surfaceHigh: "#5F2B52",
      ink: "#FDEEF8", inkMuted: "#CD9CC0", outline: "#9E6B92",
      primary: "#F58BC0", onPrimary: "#4A0E32",
      primaryContainer: "#7A1E52", onPrimaryContainer: "#FFD9EC",
      accentTeal: "#63D2D8", accentAmber: "#FFB84D", accentGreen: "#8ED081",
      accentCoral: "#FF9E73", accentBlue: "#8AB4FF", accentRose: "#E86AC0",
      accentViolet: "#B79CFF", accentVioletLight: "#DCD2FF",
      heroIn: "#FFE0F0", heroOut: "#FFE3D3",
      heroGrad: "linear-gradient(135deg, {primary} 0%, {secondary} 58%, {green} 115%)",
      heroPrimary: "#7A1E52", heroSecondary: "#9E2A6B", heroGreen: "#4A3A8C",
      heroBlobB: "rgba(255, 224, 207, 0.22)",
      blob1a: "#F58BC0", blob1b: "#7A1E52",
      blob2a: "#FFB84D", blob2b: "#8A5A12",
      blob3a: "#B79CFF", blob3b: "#4A3A8C",
    },
  },
};

export const THEMES: ThemeDef[] = [LAGOON, DAWN, FOREST, MIDNIGHT, OCEAN, CORAL, GOLDEN, BERRY];
export const DEFAULT_THEME_ID = "lagoon";

export function getTheme(id: string): ThemeDef {
  return THEMES.find((t) => t.id === id) ?? LAGOON;
}

type EmittedToken = Exclude<keyof ThemeTokens, "heroPrimary" | "heroSecondary" | "heroGreen">;

const TOKEN_VARS: Record<EmittedToken, string> = {
  bg: "--bg",
  surface: "--surface",
  surfaceLow: "--surface-low",
  surfaceContainer: "--surface-container",
  surfaceHigh: "--surface-high",
  ink: "--ink",
  inkMuted: "--ink-muted",
  outline: "--outline",
  primary: "--primary",
  onPrimary: "--on-primary",
  primaryContainer: "--primary-container",
  onPrimaryContainer: "--on-primary-container",
  accentTeal: "--accent-teal",
  accentAmber: "--accent-amber",
  accentGreen: "--accent-green",
  accentCoral: "--accent-coral",
  accentBlue: "--accent-blue",
  accentRose: "--accent-rose",
  accentViolet: "--accent-violet",
  accentVioletLight: "--accent-violet-light",
  heroIn: "--hero-in",
  heroOut: "--hero-out",
  heroGrad: "--hero-grad",
  heroBlobB: "--hero-blob-b",
  blob1a: "--blob1-a",
  blob1b: "--blob1-b",
  blob2a: "--blob2-a",
  blob2b: "--blob2-b",
  blob3a: "--blob3-a",
  blob3b: "--blob3-b",
};

function hexToRgb(hex: string): [number, number, number] {
  const c = hex.replace("#", "");
  return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)];
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  const part = (n: number) => Math.round(n).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Returns a text-safe variant of `hex` on background `againstHex`:
 * blends toward black (light bg) or white (dark bg) in 5% steps until
 * the WCAG contrast ratio reaches `minRatio`. Colours that already pass
 * are returned unchanged, so vivid fills stay vivid — only text picks
 * up the adjusted value.
 */
export function textVariant(hex: string, againstHex: string, minRatio = 4.5): string {
  const ratio = (a: string, b: string) => {
    const hi = Math.max(relativeLuminance(a), relativeLuminance(b));
    const lo = Math.min(relativeLuminance(a), relativeLuminance(b));
    return (hi + 0.05) / (lo + 0.05);
  };
  if (ratio(hex, againstHex) >= minRatio) return hex;
  const target = relativeLuminance(againstHex) > 0.18 ? [0, 0, 0] : [255, 255, 255];
  const from = hexToRgb(hex);
  for (let t = 0.05; t <= 1.001; t += 0.05) {
    const mixed = rgbToHex(from.map((v, i) => v + (target[i] - v) * t) as [number, number, number]);
    if (ratio(mixed, againstHex) >= minRatio) return mixed;
  }
  return rgbToHex(target as [number, number, number]);
}

/**
 * Picks black or white — whichever gives the better worst-case contrast
 * across the given backgrounds. Against any single colour the winner is
 * guaranteed ≥ ~4.58:1 (the crossover point), so custom accent text
 * always meets WCAG AA for normal text without altering the accent.
 */
export function bestForeground(backgrounds: string[]): string {
  const ratio = (fg: string, bg: string) => {
    const hi = Math.max(relativeLuminance(fg), relativeLuminance(bg));
    const lo = Math.min(relativeLuminance(fg), relativeLuminance(bg));
    return (hi + 0.05) / (lo + 0.05);
  };
  const score = (fg: string) => Math.min(...backgrounds.map((bg) => ratio(fg, bg)));
  return score("#FFFFFF") >= score("#000000") ? "#FFFFFF" : "#000000";
}

export function resolveHeroGrad(tokens: ThemeTokens, overrides: { primary?: string; secondary?: string }): string {
  return tokens.heroGrad
    .replaceAll("{primary}", overrides.primary ?? tokens.heroPrimary)
    .replaceAll("{secondary}", overrides.secondary ?? tokens.heroSecondary)
    .replaceAll("{green}", tokens.heroGreen);
}

/** Writes every token (plus category colours) as CSS variables on `root`. */
export function applyTokens(
  root: HTMLElement,
  theme: ThemeDef,
  mode: ThemeMode,
  overrides: { primary?: string; secondary?: string; tertiary?: string; bg?: string; surface?: string },
): void {
  const tokens = theme.modes[mode];
  (Object.keys(TOKEN_VARS) as EmittedToken[]).forEach((key) => {
    const value =
      key === "heroGrad"
        ? resolveHeroGrad(tokens, overrides)
        : tokens[key];
    root.style.setProperty(TOKEN_VARS[key], value);
  });
  if (overrides.primary) {
    root.style.setProperty("--primary", overrides.primary);
    // Custom primary: auto-pick the higher-contrast foreground (≥4.5:1 guaranteed).
    root.style.setProperty("--on-primary", bestForeground([overrides.primary]));
  }
  if (overrides.primary || overrides.secondary) {
    // Hero gradient changed by an override: pick the foreground with the
    // best worst-case contrast across all three gradient stops.
    root.style.setProperty(
      "--on-hero",
      bestForeground([
        overrides.primary ?? tokens.heroPrimary,
        overrides.secondary ?? tokens.heroSecondary,
        tokens.heroGreen,
      ]),
    );
  }
  if (overrides.secondary) root.style.setProperty("--accent-teal", overrides.secondary);
  if (overrides.tertiary) root.style.setProperty("--accent-amber", overrides.tertiary);
  if (overrides.bg) root.style.setProperty("--bg", overrides.bg);
  if (overrides.surface) root.style.setProperty("--surface", overrides.surface);
  (Object.keys(theme.categories) as CategoryKey[]).forEach((key) => {
    root.style.setProperty(`--cat-${key}`, theme.categories[key]);
  });
}
