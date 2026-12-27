const PATHS = {
  groups: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  reload: 'M20 11a8 8 0 1 0-2.3 6.3M20 4v7h-7',
  maximize: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  rename: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  power: 'M12 3v9M7 6.5a8 8 0 1 0 10 0',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  plus: 'M12 5v14M5 12h14',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  minus: 'M5 12h14',
  sound: 'M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7',
  muted: 'M4 9v6h4l5 4V5L8 9zM16.5 9.5l5 5M21.5 9.5l-5 5',
  minimize: 'M5 19h14',
  single: 'M4 5h16v14H4z',
  collapse: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
  library: 'M5 4h4v16H5zM11 4h4v16h-4zM17 5l3 .8-3.5 14.5-1-.3',
  dashboard: 'M4 4h16v6H4zM4 14h7v6H4zM15 14h5v6h-5z',
  details: 'M4 5h16v14H4zM15 5v14',
  gear: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4v6M8 14v6',
  broom: 'M19 4l-7 7M9 10l5 5-3 6c-4-1-7-4-8-8zM7 14l3 3',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  );
}

interface ButtonProps {
  icon: IconName;
  label: string;
  danger?: boolean;
  /** Botão de liga/desliga: true quando ligado. */
  pressed?: boolean;
  onClick: () => void;
}

export function IconButton({ icon, label, danger, pressed, onClick }: ButtonProps) {
  return (
    <button
      type="button"
      className={danger ? 'icon-button danger' : 'icon-button'}
      aria-pressed={pressed}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <Icon name={icon} />
    </button>
  );
}
