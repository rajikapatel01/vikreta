// Jaipur-jali block-print background for the Vikreta Glass shell.
// A fixed, low-opacity SVG pattern over the warm cream gradient (body background),
// with a soft scrim so glass surfaces read clearly on top.
export function VikretaBackground() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <svg
        className="absolute inset-0 h-full w-full opacity-[0.22]"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="vkjali" width="120" height="120" patternUnits="userSpaceOnUse">
            <g fill="none" stroke="#b8512f" strokeWidth="1.6" strokeLinejoin="round">
              <path d="M60 2 L118 60 L60 118 L2 60 Z" />
              <path d="M60 18 Q68 52 102 60 Q68 68 60 102 Q52 68 18 60 Q52 52 60 18 Z" />
            </g>
            <g transform="translate(60 60)" fill="none" stroke="#c98a1e" strokeWidth="1.5">
              <ellipse cx="0" cy="-15" rx="5.5" ry="13" transform="rotate(0)" />
              <ellipse cx="0" cy="-15" rx="5.5" ry="13" transform="rotate(45)" />
              <ellipse cx="0" cy="-15" rx="5.5" ry="13" transform="rotate(90)" />
              <ellipse cx="0" cy="-15" rx="5.5" ry="13" transform="rotate(135)" />
              <ellipse cx="0" cy="-15" rx="5.5" ry="13" transform="rotate(180)" />
              <ellipse cx="0" cy="-15" rx="5.5" ry="13" transform="rotate(225)" />
              <ellipse cx="0" cy="-15" rx="5.5" ry="13" transform="rotate(270)" />
              <ellipse cx="0" cy="-15" rx="5.5" ry="13" transform="rotate(315)" />
              <circle r="4" stroke="#b8512f" />
            </g>
            <g fill="#b8512f">
              <circle cx="0" cy="0" r="3" /><circle cx="120" cy="0" r="3" />
              <circle cx="0" cy="120" r="3" /><circle cx="120" cy="120" r="3" />
            </g>
            <animateTransform attributeName="patternTransform" type="translate" from="0 0" to="0 120" dur="48s" repeatCount="indefinite" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="1440" height="900" fill="url(#vkjali)" />
      </svg>
      {/* Cream lightness wash — mutes the jali so glass surfaces read clearly */}
      <div className="absolute inset-0" style={{ background: "#fbf4e6", opacity: 0.55 }} />
      {/* Scrim — lift the centre, deepen the edges so glass cards pop */}
      <div
        className="absolute inset-0"
        style={{ background: "radial-gradient(120% 90% at 50% -8%, rgba(248,240,223,0.25), rgba(234,215,182,0.45))" }}
      />
    </div>
  );
}
