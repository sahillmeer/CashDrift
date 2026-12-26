import type { ReactNode } from 'react';
import { Plus } from 'lucide-react';
import './NavigationDock.css';

export interface DockItem<T extends string = string> {
  id: T;
  label: string;
  icon: ReactNode;
}

export interface NavigationDockProps<T extends string = string> {
  items: DockItem<T>[];
  activeId: T;
  onSelect: (id: T) => void;
  onQuickAdd?: () => void;
  quickAddOpen?: boolean;
  /** When true, renders inline for preview showcase instead of fixed bottom */
  inline?: boolean;
}

export function NavigationDock<T extends string = string>({
  items,
  activeId,
  onSelect,
  onQuickAdd,
  quickAddOpen = false,
  inline = false,
}: NavigationDockProps<T>) {
  return (
    <nav
      aria-label="Primary navigation"
      className={`cd-dock ${inline ? 'cd-dock--inline' : 'cd-dock--floating'}`}
    >
      <div className="cd-dock__pill">
        {items.map((item) => {
          const active = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              className={`cd-dock__item ${active ? 'is-active' : ''}`}
              onClick={() => onSelect(item.id)}
            >
              <span className="cd-dock__icon" aria-hidden="true">
                {item.icon}
              </span>
              <span className="cd-dock__label">{item.label}</span>
              <span className="cd-dock__dot" aria-hidden="true" />
            </button>
          );
        })}
      </div>
      {onQuickAdd ? (
        <button
          type="button"
          className={`cd-dock__fab ${quickAddOpen ? 'is-open' : ''}`}
          aria-label={quickAddOpen ? 'Close Quick Add' : 'Quick Add'}
          aria-haspopup="dialog"
          aria-expanded={quickAddOpen}
          onClick={onQuickAdd}
        >
          <Plus aria-hidden="true" />
        </button>
      ) : null}
    </nav>
  );
}
