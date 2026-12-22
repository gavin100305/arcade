// Same aspect ratio and registration as wave.webp. Both layers share the
// actor's floating wrapper, so the ink stays aligned even during a resize.
export function BootArt() {
  return (
    <svg className="boot-art" viewBox="39.62 0 320.76 440" fill="none"
      stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <g className="power-on">
        <circle cx="249" cy="78" r="68" strokeWidth="6" />
        <circle cx="249" cy="78" r="81" strokeDasharray="3 14" strokeWidth="9" />
        {[0, 90, 180, 270].map(angle => (
          <path key={angle} transform={`rotate(${angle} 249 78)`} d="M249 -42v-42M315 12l18-18" strokeWidth="7" />
        ))}
      </g>
      <g className="traces">
        {[-1, 1].map(side => (
          <g key={side} transform={`translate(200 202) scale(${side} 1)`}>
            <path pathLength="1" d="M122 0h61l87-87h82l48-48h440"/>
            <path pathLength="1" d="M149 0h52l72-72h92l48-48h427"/>
            <path pathLength="1" d="M157 15h54l71 71h126l48 48h384"/>
            <path pathLength="1" d="M148 30h56l71 71h126l48 48h391"/>
            <path pathLength="1" d="M224 15h51l24 24h84"/>
            <circle pathLength="1" cx="393" cy="39" r="10"/>
            <path pathLength="1" d="M206 -120h17v-17h17v17h17v17h-17v17h-17v-17h-17Z"/>
            <path pathLength="1" d="M195 113l25 25m0-25-25 25"/>
          </g>
        ))}
      </g>
      <g className="shell">
        <path pathLength="1" d="M143 130Q131 119 136 82L139 56Q143 12 212 19L273 26Q319 30 317 82L313 114Q309 154 250 146L171 138Q153 137 143 130Z"/>
        <path pathLength="1" d="M160 138L271 161Q290 165 284 195L271 263Q269 280 246 276L126 252Q110 249 115 226L128 173M129 254L124 284L241 312L247 278"/>
        <path pathLength="1" d="M151 139L114 105L103 59L101 28L91 23L83 3H51L41 32L57 71L68 129L104 162L131 183Q145 181 151 139ZM284 201L304 192L354 269Q368 291 336 302L279 231"/>
        <path pathLength="1" d="M175 300L172 338L129 422L71 410L114 324L125 284M189 301L166 427L210 435L236 311"/>
      </g>
      <g className="details">
        <rect pathLength="1" x="0" y="0" width="142" height="68" rx="12" transform="translate(180 42) rotate(6)"/>
        <path pathLength="1" d="M200 93L204 59L303 71L300 105ZM137 58Q162 35 155 87Q150 117 136 99M222 50L283 57"/>
        <path pathLength="1" d="M78 104L107 97M59 70L101 60M84 131L111 107M299 252L327 231M319 276L343 259M124 316L166 338M180 334L231 344M104 357L151 382M176 386L219 394"/>
        <rect pathLength="1" width="116" height="40" rx="5" transform="translate(171 150) rotate(14)"/>
        <path pathLength="1" d="M194 197L189 226L245 239L251 210M179 239L248 255M216 208q-5-1-6 8t5 7q4-1 5-8t-4-7M225 210l9 2-10 12"/>
      </g>
      <path className="lights" d="M236 71L235 83M276 75L275 87" strokeWidth="12"/>
    </svg>
  );
}
