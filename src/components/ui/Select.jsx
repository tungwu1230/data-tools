/**
 * Base select. Styled by the global `select` rule in workspace.css.
 *
 * Pass `options` as strings or `{ value, label }` objects, or pass `<option>`
 * children directly. `placeholder` adds a leading empty option.
 */
export function Select({ options, placeholder, children, ...props }) {
  return (
    <select {...props}>
      {placeholder != null && <option value="">{placeholder}</option>}
      {options
        ? options.map((o) => {
            const { value, label } = typeof o === "string" ? { value: o, label: o } : o;
            return (
              <option key={value} value={value}>
                {label}
              </option>
            );
          })
        : children}
    </select>
  );
}
