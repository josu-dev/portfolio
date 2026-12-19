export function SpecularFieldBorder() {
  return (
    <svg
      aria-hidden="true"
      className="contact-field-svg pointer-events-none absolute inset-0 z-10 size-full"
    >
      <rect
        x="0"
        y="0"
        width="100%"
        height="100%"
        rx="8"
        ry="8"
        fill="none"
        pathLength={100}
        stroke="rgba(226, 236, 255, 0.26)"
        strokeWidth="5"
        strokeLinecap="round"
        className="specular-stroke-bleed"
      />
      <rect
        x="0"
        y="0"
        width="100%"
        height="100%"
        rx="8"
        ry="8"
        fill="none"
        pathLength={100}
        stroke="rgba(220, 232, 255, 0.28)"
        strokeWidth="2"
        strokeLinecap="round"
        className="specular-stroke-outer"
      />
      <rect
        x="0"
        y="0"
        width="100%"
        height="100%"
        rx="8"
        ry="8"
        fill="none"
        pathLength={100}
        stroke="rgba(240, 246, 255, 0.52)"
        strokeWidth="2"
        strokeLinecap="round"
        className="specular-stroke-mid"
      />
      <rect
        x="0"
        y="0"
        width="100%"
        height="100%"
        rx="8"
        ry="8"
        fill="none"
        pathLength={100}
        stroke="rgba(255, 255, 255, 0.9)"
        strokeWidth="2"
        strokeLinecap="round"
        className="specular-stroke-core"
      />
    </svg>
  )
}
