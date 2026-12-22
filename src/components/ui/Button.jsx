const variants = {
  default: null,
  primary: "primary",
  text: "text",
  bare: "bare",
  ghost: "ghost",
  danger: "danger",
};
const sizes = { md: null, sm: "size-sm" };

/**
 * Base button. Visual styles come from workspace.css: the default look is the
 * global `button` rule, and each variant adds one class.
 *
 * - default: bordered secondary button
 * - primary: filled green call to action
 * - text:    green text link style
 * - bare:    no border or background (icon buttons)
 * - ghost:   borderless, muted text; for low-emphasis actions
 * - danger:  bordered, red text; for destructive actions
 *
 * `size="sm"` is the compact size used in the advanced dialogs. `full`
 * stretches it to the container width. Extra classes (e.g. `tab`, `tool`,
 * `desktop`) go through `className`.
 */
export function Button({
  variant = "default",
  size = "md",
  full = false,
  className,
  type = "button",
  ...props
}) {
  const classes = [variants[variant], sizes[size], full && "full", className].filter(Boolean).join(" ");
  return <button type={type} className={classes || undefined} {...props} />;
}
