export const logo = (
  <svg viewBox="0 0 36 36">
    <rect width="36" height="36" rx="10" fill="#08634f" />
    <path
      d="M7 22l11 6 11-6M7 17l11 6 11-6"
      fill="none"
      stroke="#b5e8b9"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <path d="M6 12l12-6 12 6-12 6z" fill="white" />
  </svg>
);
const designs = [
  <>
    <rect x="29" y="6" width="57" height="40" rx="6" fill="#9fd7b8" />
    <path d="M29 18h57M68 18v28M29 31h57" />
    <rect x="6" y="22" width="55" height="39" rx="6" fill="#fff" />
    <path d="M6 34h55M24 34v27M6 47h55" />
    <rect x="38" y="26" width="14" height="4" rx="2" fill="#19765d" stroke="none" />
  </>,
  <>
    <path d="M7 57h80" />
    <rect x="13" y="33" width="13" height="24" rx="3" fill="#ccd9fa" />
    <rect x="33" y="17" width="13" height="40" rx="3" fill="#91acec" />
    <rect x="53" y="27" width="13" height="30" rx="3" fill="#ccd9fa" />
    <circle cx="63" cy="21" r="15" fill="#fff" fillOpacity=".7" />
    <path d="M74 32l12 12" strokeWidth="5" />
    <path d="M55 24l6-7 5 5 5-7" />
  </>,
  <>
    <rect x="7" y="10" width="76" height="48" rx="6" fill="white" />
    <path d="M7 23h76M7 35h76M7 47h76M32 10v48M58 10v48" />
    <rect x="31" y="5" width="28" height="57" rx="4" fill="#ffcf81" />
    <path d="M31 20h28M38 29h14m-14 10h14m-14 10h14M14 16h10m41 0h10" />
  </>,
  <>
    <rect x="9" y="7" width="56" height="52" rx="6" fill="white" />
    <path d="M19 20h34M19 30h22M19 40h17M19 50h17" />
    <circle cx="64" cy="40" r="20" fill="#c4b5ec" />
    <path d="M54 40l7 7 13-15" strokeWidth="3.5" />
  </>,
];
export function TaskArt({ index }) {
  return (
    <svg
      viewBox="0 0 94 66"
      fill="none"
      stroke="#193f38"
      strokeWidth="1.8"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {designs[index]}
    </svg>
  );
}
