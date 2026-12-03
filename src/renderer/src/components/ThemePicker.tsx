import { paletteOf, THEMES, type ThemeName } from '../../../shared/theme';

const NAMES: Record<ThemeName, string> = {
  roxo: 'Roxo (padrão)',
  azul: 'Azul',
  ciano: 'Ciano',
  verde: 'Verde',
  laranja: 'Laranja',
  vermelho: 'Vermelho',
  rosa: 'Rosa',
  cinza: 'Cinza',
};

interface Props {
  /** null enquanto carrega. */
  selected: ThemeName | null;
  onChoose: (theme: ThemeName) => void;
}

export function ThemePicker({ selected, onChoose }: Props) {
  return (
    <fieldset className="setting" disabled={selected === null}>
      <legend>Cor do app</legend>
      <div className="swatches">
        {THEMES.map((theme) => {
          const palette = paletteOf(theme);
          return (
            <label key={theme} className="swatch">
              <input
                type="radio"
                name="theme"
                checked={selected === theme}
                onChange={() => onChoose(theme)}
              />
              <span
                className="swatch-color"
                aria-hidden
                style={{
                  background: `linear-gradient(135deg, ${palette.primaryFrom}, ${palette.primaryTo} 55%, ${palette.dockTop} 56%)`,
                }}
              />
              {NAMES[theme]}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
