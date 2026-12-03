export function GameIcon({ name, icon }: { name: string; icon: string | null }) {
  if (icon) return <img className="game-icon" src={icon} alt="" />;
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? '?';
  return (
    <span className="game-icon placeholder" aria-hidden>
      {initial}
    </span>
  );
}
