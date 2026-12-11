import { useId } from "react";

/**
 * Deterministic mock company logo: a monogram tile whose colours and mark are derived
 * from the company name, so the same (synthetic) company always looks the same.
 * Purely decorative; no external images are loaded.
 */
const PALETTES: [string, string][] = [
  ["#7b1e2b", "#e08aa1"],
  ["#1f3a5f", "#6fa8dc"],
  ["#264d3b", "#8fd3a8"],
  ["#5b3a8a", "#c3a6f0"],
  ["#7a4b12", "#f0c27b"],
  ["#14505c", "#7fd6d9"],
  ["#3d3d4e", "#b8b8cc"],
  ["#6b2d5c", "#f29ac7"],
];

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function initials(company: string) {
  const words = company
    .replace(/^demo\s+/i, "")
    .split(/[\s\-–—&]+/)
    .filter((w) => /[a-z0-9]/i.test(w));
  return (
    (words.length > 1 ? words[0]![0]! + words[1]![0]! : (words[0] ?? "?").slice(0, 2)) || "?"
  ).toUpperCase();
}

export function CompanyLogo({ company, size = 44 }: { company: string; size?: number }) {
  // Unique per instance: a gradient defined inside a hidden copy would not paint.
  const uid = useId().replace(/:/g, "");
  const h = hash(company);
  const [dark, light] = PALETTES[h % PALETTES.length]!;
  const mark = (h >> 4) % 4;
  const id = `logo-${uid}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      role="img"
      aria-label={`${company} logo (mock)`}
      className="k-logo"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={dark} />
          <stop offset="1" stopColor={light} stopOpacity="0.85" />
        </linearGradient>
      </defs>
      <rect width="44" height="44" rx="11" fill={`url(#${id})`} />
      {mark === 0 && <circle cx="35" cy="9" r="5" fill="#fff" opacity="0.22" />}
      {mark === 1 && <path d="M30 4h10v10z" fill="#fff" opacity="0.22" />}
      {mark === 2 && <rect x="31" y="31" width="9" height="9" rx="2" fill="#fff" opacity="0.2" />}
      {mark === 3 && <path d="M4 40 L14 30 L14 40 Z" fill="#fff" opacity="0.2" />}
      <text
        x="22"
        y="27.5"
        textAnchor="middle"
        fontSize="15"
        fontWeight="700"
        fill="#fff"
        style={{ letterSpacing: "0.04em", fontFamily: "var(--font-sans)" }}
      >
        {initials(company)}
      </text>
    </svg>
  );
}
