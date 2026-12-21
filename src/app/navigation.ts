import {
  ChartPie,
  CircleUserRound,
  House,
  ReceiptText,
  Target,
  type LucideIcon,
} from "lucide-react";

export type TabId = "home" | "activity" | "goals" | "insights" | "you";

export interface NavItem {
  id: TabId;
  label: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { id: "home", label: "Home", icon: House },
  { id: "activity", label: "Activity", icon: ReceiptText },
  { id: "goals", label: "Goals", icon: Target },
  { id: "insights", label: "Insights", icon: ChartPie },
  { id: "you", label: "You", icon: CircleUserRound },
];
