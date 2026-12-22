/**
 * Base text field. Styled by the global `input` rule in workspace.css.
 * Defaults to type="text"; pass type="search" etc. as needed.
 */
export function Input({ type = "text", ...props }) {
  return <input type={type} {...props} />;
}

/** Checkbox using the primary accent colour (see `input[type="checkbox"]`). */
export function Checkbox(props) {
  return <input type="checkbox" {...props} />;
}
