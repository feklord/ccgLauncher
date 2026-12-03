interface Props<T extends string> {
  title: string;
  name: string;
  values: readonly T[];
  options: Record<T, { label: string; hint: string }>;
  /** null enquanto carrega. */
  selected: T | null;
  onChoose: (value: T) => void;
}

export function ChoiceSetting<T extends string>(props: Props<T>) {
  const { title, name, values, options, selected, onChoose } = props;
  return (
    <fieldset className="setting" disabled={selected === null}>
      <legend>{title}</legend>
      {values.map((value) => (
        <label key={value}>
          <input
            type="radio"
            name={name}
            checked={selected === value}
            onChange={() => onChoose(value)}
          />
          <span>
            {options[value].label}
            <small className="muted">{options[value].hint}</small>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
