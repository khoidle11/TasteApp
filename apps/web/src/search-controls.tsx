export function SearchField({
  name,
  value = "",
  onChange
}: {
  name?: string;
  value?: string;
  onChange?: (value: string) => void;
}) {
  return (
    <label className="search-field">
      <span className="sr-only">Search for a dish</span>
      <input
        name={name}
        type="search"
        {...(onChange
          ? {
              value,
              onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
                onChange(event.target.value);
              }
            }
          : { defaultValue: value })}
        placeholder="What are you craving?"
      />
      <span aria-hidden="true">⌕</span>
    </label>
  );
}

export function FilterChip({
  label,
  selected = false,
  onToggle
}: {
  label: string;
  selected?: boolean;
  onToggle?: () => void;
}) {
  return (
    <button
      onClick={onToggle}
      aria-pressed={selected}
      className={`filter-chip${selected ? " filter-chip-selected" : ""}`}
      type="button"
    >
      {label}
    </button>
  );
}
