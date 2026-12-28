import type { ReactNode } from 'react';

/** 어두운 원형 상판. 가운데·받침·테두리 색만 스킨마다 다르다 */
function DarkTableTop({
  id,
  colors,
  children,
}: {
  id: string;
  colors: { core: string; base: string; rim: string };
  children: ReactNode;
}) {
  return (
    <>
      <defs>
        <radialGradient id={id + '-extra'}>
          <stop stopColor={colors.core} />
          <stop offset="1" stopColor="#101a28" />
        </radialGradient>
      </defs>
      <ellipse
        cx="300"
        cy="278"
        rx="292"
        ry="239"
        fill="#080c17"
        stroke={colors.base}
        strokeWidth="9"
      />
      <ellipse
        cx="300"
        cy="257"
        rx="289"
        ry="236"
        fill={'url(#' + id + '-extra)'}
        stroke={colors.rim}
        strokeWidth="4"
      />
      {children}
    </>
  );
}

export function MysticPortal({ id }: { id: string }) {
  return (
    <DarkTableTop id={id} colors={{ core: '#16544f', base: '#966024', rim: '#eab45e' }}>
      <g fill="none" stroke="#f4bd5b">
        {[212, 198, 183, 147].map((r) => (
          <ellipse
            key={r}
            cx="300"
            cy="257"
            rx={r * 1.2}
            ry={r}
            opacity=".65"
            strokeWidth={r === 198 ? 4 : 1.5}
          />
        ))}
        {Array.from({ length: 24 }, (_, i) => (
          <g key={i} transform={'translate(300 257) scale(1.2 1) rotate(' + i * 15 + ')'}>
            <path d="M0-203v15m-5-12 5-3 5 3m-9 13 4 5 5-7" strokeWidth="2" />
          </g>
        ))}
        <path
          d="m300 92 170 165-170 165-170-165zM180 140h240v234H180z"
          strokeWidth="2"
          opacity=".6"
        />
        <path d="M300 123 439 337H161ZM300 391 161 177h278Z" strokeWidth="2" opacity=".45" />
        <ellipse cx="300" cy="257" rx="88" ry="73" fill="#092c2c" strokeWidth="3" />
        <path d="m258 257 42-30 42 30-42 30z" fill="#4c9c80" />
        <circle cx="300" cy="257" r="15" fill="#a4eac9" />
      </g>
    </DarkTableTop>
  );
}

export function SakuraNight({ id }: { id: string }) {
  return (
    <DarkTableTop id={id} colors={{ core: '#312344', base: '#886295', rim: '#d6b3e3' }}>
      <g>
        <circle cx="411" cy="128" r="43" fill="#f4d9e7" opacity=".85" />
        <circle cx="426" cy="117" r="40" fill="#322642" />
        <path d="M80 370q100-120 205-18t230-30v130H80z" fill="#452e57" />
        <path d="M105 395q105-70 210-10t167-45" fill="none" stroke="#8d659d" strokeWidth="2" />
        {Array.from({ length: 18 }, (_, i) => (
          <g key={i} transform={'translate(' + (80 + i * 26) + ' ' + (90 + Math.sin(i) * 12) + ')'}>
            <path
              d="M0-22Q-10 36 0 85M0 8l-15 19M0 23l14 22"
              fill="none"
              stroke="#6b4d80"
              strokeWidth="2"
            />
            {[0, 17, 34, 50].map((y, k) => (
              <ellipse
                key={y}
                cx={k % 2 ? 6 : -6}
                cy={y}
                rx="7"
                ry="11"
                fill={i % 2 ? '#c29acb' : '#9779bc'}
                opacity=".8"
              />
            ))}
          </g>
        ))}
        <path d="M138 408 455 360" stroke="#d2c2df" strokeWidth="5" />
        <path d="m151 404-41 7" stroke="#9b5983" strokeWidth="10" />
        {Array.from({ length: 13 }, (_, i) => (
          <circle
            key={i}
            cx={75 + i * 37}
            cy={225 + (i % 4) * 40}
            r={i % 2 ? 2 : 3}
            fill="#efc0da"
            opacity=".7"
          />
        ))}
        <ellipse
          cx="300"
          cy="257"
          rx="267"
          ry="216"
          fill="none"
          stroke="#a57cb5"
          strokeDasharray="5 12"
        />
      </g>
    </DarkTableTop>
  );
}
