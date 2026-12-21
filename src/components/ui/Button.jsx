const variants = {
  default: null,
  primary: "primary",
  text: "text",
  bare: "bare",
};

/**
 * Base button. Visual styles come from workspace.css: the default look is the
 * global `button` rule, and each variant adds one class.
 *
 * - default: bordered secondary button
 * - primary: filled green call to action
 * - text:    green text link style
 * - bare:    no border or background (icon buttons)
 *
 * `full` stretches it to the container width. Extra classes (e.g. `tab`,
 * `tool`, `desktop`) go through `className`.
 */
export function Button({ variant = "default", full = false, className, type = "button", ...props }) {
  const classes = [variants[variant], full && "full", className].filter(Boolean).join(" ");
  return <button type={type} className={classes || undefined} {...props} />;
}
