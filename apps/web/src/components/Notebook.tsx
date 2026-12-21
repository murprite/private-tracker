export function Notebook() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 220 160"
      className="notebook"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <ellipse
        cx="110"
        cy="85"
        rx="87"
        ry="66"
        fill="var(--accent)"
        stroke="none"
      />
      <ellipse
        cx="109"
        cy="139"
        rx="77"
        ry="4"
        fill="currentColor"
        opacity=".12"
        stroke="none"
      />
      <g transform="rotate(-9 96 81)">
        <rect
          x="61"
          y="23"
          width="82"
          height="111"
          rx="9"
          fill="var(--primary)"
        />
        <rect
          x="57"
          y="19"
          width="81"
          height="110"
          rx="8"
          fill="var(--paper)"
        />
        <path d="M73 20v108" opacity=".5" />
        {[34, 54, 74, 94, 114].map((y) => (
          <path key={y} d={`M51 ${y}h12`} strokeWidth="4" />
        ))}
        <path d="M88 89h34M88 100h26M88 111h17" opacity=".55" />
        <path
          d="M104 72C84 71 83 61 83 51c18 0 22 8 21 21Zm0-9c-1-18 10-23 23-25-1 15-6 24-23 25Z"
          fill="#9ecc9e"
        />
        <path d="M104 78V62" />
      </g>
      <path
        d="M151 94c-25-12-38 10-24 34 8 14 15 11 24 9 10 2 17 5 25-9 13-25-2-45-25-34Z"
        fill="#9ecc9e"
      />
      <path
        d="M151 96q1-12-7-19M152 87q2-15 19-14-4 14-19 14Z"
        fill="var(--paper)"
      />
      <path d="M132 108q1-7 8-7" stroke="white" />
      <path
        d="M166 29v15m-7-7h14M31 94v10m-5-5h10M186 61v6m-3-3h6"
        strokeWidth="2"
      />
    </svg>
  )
}
