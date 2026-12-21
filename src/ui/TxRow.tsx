import type { LucideIcon } from "lucide-react";
import { textVariant } from "../theme/themes";
import { useTheme } from "../theme/ThemeProvider";

interface TxRowProps {
  name: string;
  detail: string;
  amount: string;
  positive: boolean;
  icon: LucideIcon;
  color: string;
  /** When provided, the row becomes an interactive (button-like) element. */
  onSelect?: () => void;
  trailing?: React.ReactNode;
}

export function TxRow({ name, detail, amount, positive, icon: Icon, color, onSelect, trailing }: TxRowProps) {
  const { theme, prefs } = useTheme();
  const clickable = onSelect !== undefined;
  return (
    <li
      className={`tx${clickable ? " is-clickable" : ""}`}
      onClick={onSelect}
      role={clickable ? "button" : undefined}
      tabIndex={clickable ? 0 : undefined}
      onKeyDown={
        clickable
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect?.();
              }
            }
          : undefined
      }
    >
      <span className="tx-icon" style={{ background: `${color}22`, color }}>
        <Icon size={19} />
      </span>
      <span className="tx-main">
        <strong>{name}</strong>
        <small>{detail}</small>
      </span>
      {trailing}
      <span
        className={`tx-amount${positive ? " is-in" : ""}`}
        style={
          positive
            ? { color: textVariant(color, theme.modes[prefs.mode].surface) }
            : undefined
        }
      >
        {amount}
      </span>
    </li>
  );
}
