/** The bunting's measures, for the poster and the certificate too, which are drawn on the phone (src/lib/host/poster-draw.ts). */
export const TORAN = { w: 360, h: 40, flags: ["#5B2EE0", "#FFB020", "#0B6B5C", "#A61E57", "#1D5FA8", "#FFB020", "#5B2EE0", "#9A4A00", "#FFB020"] } as const;

/** The middle of flag i and the height at which it hangs on the string. */
export function toranFlag(i: number): { x: number; y: number } {
  const t = (i + 0.5) / TORAN.flags.length;
  return { x: t * TORAN.w, y: (1 - t) * (1 - t) * 6 + 2 * (1 - t) * t * 22 + t * t * 6 };
}

/** Decorative festive bunting (toran) for the home header. Static: no looping motion. public/toran.svg is the same picture. */
export function Toran({ className }: { className?: string }) {
  const { w, h, flags } = TORAN;
  return (
    <svg aria-hidden viewBox={`0 0 ${w} ${h}`} className={className} preserveAspectRatio="none">
      <path d={`M0 6 Q ${w / 2} 22 ${w} 6`} stroke="#1E1A2B" strokeOpacity="0.2" strokeWidth="1.5" fill="none" />
      {flags.map((fill, i) => {
        const { x, y } = toranFlag(i);
        return <path key={i} d={`M${x - 11} ${y} L${x + 11} ${y} L${x} ${y + 18} Z`} fill={fill} />;
      })}
    </svg>
  );
}
