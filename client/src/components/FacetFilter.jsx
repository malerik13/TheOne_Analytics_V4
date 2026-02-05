export function FacetFilter({ label, options, value, onChange, placeholder = 'All' }) {
  const safeOptions = Array.isArray(options) ? options : []
  return (
    <label className="flex flex-col gap-1 text-xs text-muted-foreground">
      <span className="uppercase tracking-[0.18em]">{label}</span>
      <select
        value={value ?? ''}
        onChange={(event) => onChange?.(event.target.value)}
        className="h-9 rounded-lg border border-border/60 bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
      >
        <option value="">{placeholder}</option>
        {safeOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}
