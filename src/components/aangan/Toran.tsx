/** Decorative festive bunting (toran) for the home header. Static: no looping motion. */
export function Toran({ className }: { className?: string }) {
  const flags = ["#5B2EE0", "#FFB020", "#0B6B5C", "#A61E57", "#1D5FA8", "#FFB020", "#5B2EE0", "#9A4A00", "#FFB020"];
  const w = 360;
  const step = w / flags.length;
  return (
    <svg aria-hidden viewBox={`0 0 ${w} 40`} className={className} preserveAspectRatio="none">
      <path d={`M0 6 Q ${w / 2} 22 ${w} 6`} stroke="#1E1A2B" strokeOpacity="0.2" strokeWidth="1.5" fill="none" />
      {flags.map((fill, i) => {
        const x = i * step + step / 2;
        // y on the quadratic curve at t = x / w
        const t = x / w;
        const y = (1 - t) * (1 - t) * 6 + 2 * (1 - t) * t * 22 + t * t * 6;
        return <path key={i} d={`M${x - 11} ${y} L${x + 11} ${y} L${x} ${y + 18} Z`} fill={fill} />;
      })}
    </svg>
  );
}
