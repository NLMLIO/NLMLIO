import { useId, type ComponentType, type CSSProperties, type ReactNode } from 'react';
import type { SkinId } from '@nlmlio/shared';
import { skinEntry } from './skin-props';
import '../styles/themed-hand.css';

const glove =
  'M31 120c0-8-3-13-10-21L6 80c-4-6-4-12 0-15 4-4 9-2 13 2l14 14-13-48c-2-7 0-12 5-14 6-2 10 2 12 8l10 32-6-44c-1-7 2-12 8-13 6 0 9 4 10 10l6 45 1-37c0-7 3-12 9-12s9 5 8 11l-1 43 6-26c1-6 6-9 11-7 5 1 7 6 5 12l-7 36c-1 11-4 22-10 31-3 5-4 9-4 14l-1 17-51-1z';

function SpiderMark() {
  return (
    <g fill="#111527" stroke="#111527" strokeLinejoin="round" strokeLinecap="round">
      <ellipse cy="3" rx="2.6" ry="5.4" />
      <circle cy="-3" r="2.1" />
      {[-1, 1].map((dir) => (
        <g key={dir} transform={`scale(${dir} 1)`} fill="none" strokeWidth="1.8">
          <path d="m1 0 5-4 2-7m-7 13 7-4 4-6m-11 12 8 2 3 6m-11-5 5 5 2 7" />
        </g>
      ))}
    </g>
  );
}

const stones = [
  { x: 31, y: 58, r: 5.6, color: '#7552ff' },
  { x: 52, y: 52, r: 6, color: '#126dff' },
  { x: 75, y: 53, r: 6, color: '#f02b49' },
  { x: 96, y: 57, r: 5.2, color: '#ff8a18' },
  { x: 21, y: 88, r: 5, color: '#17d885' },
  { x: 61, y: 86, r: 11, color: '#ffe444' },
];

function Stones() {
  return stones.map(({ x, y, r, color }) => (
    <g key={color} className="infinity-stone" transform={`translate(${x} ${y}) scale(${r})`}>
      <path
        d="m0-1.25.85.35.36.83-.3.92L0 1.3l-.85-.44-.32-.97.36-.85z"
        fill="#60401a"
        stroke="#e9c26a"
        strokeWidth=".2"
      />
      <path d="m0-1 .72.29.22.69-.24.68-.72.37-.68-.37-.22-.71.24-.68z" fill={color} />
      <path d="m-.68-.71.68-.29-.19.54-.49.47-.24-.07z" fill="#fff" opacity=".76" />
      <path d="M.74-.66.94-.02.7.66l-.72.37.2-.68.48-.4z" fill="#181432" opacity=".36" />
      <path d="m-.32-.47.38-.14.18.16-.43.24z" fill="#fff" />
    </g>
  ));
}

function Webbing() {
  // 손등에서 뻗는 선과 그 사이를 잇는 굽은 실.
  const center = 'translate(57 82)';
  return (
    <g transform={center} fill="none" stroke="#242238" strokeLinejoin="round">
      {[-148, -119, -95, -70, -43, -15, 17, 49, 80, 112, 143, 174].map((deg) => (
        <path key={deg} transform={`rotate(${deg})`} d="M0 0 Q3 -45 -2 -102" strokeWidth="1.4" />
      ))}
      {[1, 1.65, 2.35, 3.15, 3.95].map((scale) => (
        <path
          key={scale}
          transform={`scale(${scale})`}
          vectorEffect="non-scaling-stroke"
          strokeWidth="1.15"
          d="M-4-22q5 4 10 1 2 6 10 7 0 6 5 11-4 5-2 11-6 2-8 9-6-1-12 4-5-4-11-3-3-6-9-9 2-6-1-12 5-4 5-11 7-1 9-8z"
        />
      ))}
    </g>
  );
}

function ArmoredFinger({
  x,
  y,
  angle,
  length,
  width,
}: {
  x: number;
  y: number;
  angle: number;
  length: number;
  width: number;
}) {
  return (
    <g
      transform={`translate(${x} ${y}) rotate(${angle}) scale(${width / 16} ${length / 52})`}
      stroke="#513315"
      strokeWidth="1.5"
      strokeLinejoin="round"
    >
      <path d="M-7 50-8 11q0-9 7-10 8-1 9 8l-1 42z" fill="var(--armor)" />
      {[8, 23, 38].map((top) => (
        <g key={top} transform={`translate(0 ${top})`}>
          <path d="m-7 0 6-3 8 2-.4 9-7 4-7-4z" fill="var(--armor)" />
          <path d="m-5 1 4-2 6 1" fill="none" stroke="#ffe298" strokeWidth="1.35" />
        </g>
      ))}
    </g>
  );
}

/** 장갑 모양으로 잘라 낸 바탕 위에 무늬를 그린다 */
function ClippedGlove({ id, fill, children }: { id: string; fill: string; children: ReactNode }) {
  return (
    <g clipPath={`url(#${id}-shape)`}>
      <path d={glove} fill={fill} stroke="#171422" strokeWidth="3" />
      {children}
    </g>
  );
}

function PantherGlove({ id }: { id: string }) {
  return (
    <ClippedGlove id={id} fill="#262335">
      <path
        d="m32 56 15 13 12-16 17 14 15-10M24 83l20 11 13-15 21 10 15-13M34 115l24 12 25-16"
        fill="none"
        stroke="#ba77ff"
        strokeWidth="2.5"
      />
      <path
        d="m23 20 3 28 6 3-4-31m17-15 3 35 6 2-4-36m24 5-1 32 5 1 1-32m18 23-5 22 4 2 6-23"
        fill="#e5d9ed"
        stroke="#878196"
        strokeWidth="1.5"
      />
      <path d="m34 77 20-8 24 8-20 28z" fill="#4b3c61" stroke="#ac76e4" strokeWidth="2" />
      <path d="m45 78 11 7-5-13m18 6-11 7 5-13" fill="#cbb2f1" />
    </ClippedGlove>
  );
}

function PirateGlove({ id }: { id: string }) {
  return (
    <ClippedGlove id={id} fill="#b9573f">
      <path d="M3 70q26 12 49 1t55-8v45H3z" fill="#332329" />
      <path
        d="m35 82 14 9 10-12 15 10 14-8M27 93l17 10 15-12 17 9 15-7"
        fill="none"
        stroke="#ed5d4e"
        strokeWidth="2"
      />
      <path d="m22 116 69-3-5 31H26z" fill="#db3436" stroke="#772334" strokeWidth="3" />
      <path d="m25 120 62-3-2 8-59 3z" fill="#f1c966" />
      <path d="m55 123 7-5 6 6-6 5z" fill="#fff0ad" />
    </ClippedGlove>
  );
}

function SpiderGlove({ id }: { id: string }) {
  return (
    <>
      <path d={glove} fill={`url(#${id}-cloth)`} />
      <g clipPath={`url(#${id}-shape)`}>
        <Webbing />
        <path
          d="m22 86 17 16 7 11-6 18-12-5zM94 77l-12 18-8 22 10 12 12-17z"
          fill="#274ca0"
          stroke="#13264c"
          strokeWidth="1.8"
        />
        <path
          d="M25 111q24 19 63 3l-3 28-56-2z"
          fill="#213f84"
          stroke="#121e39"
          strokeWidth="2.5"
        />
        <path d="m34 126 11 4m24-2 9-3" stroke="#5d99d9" strokeWidth="2.2" />
        <g transform="translate(58 83) scale(1.62)">
          <SpiderMark />
        </g>
      </g>
      <path d={glove} fill="none" stroke="#181c32" strokeWidth="2.6" />
    </>
  );
}

function Gauntlet() {
  return (
    <>
      <path d={glove} fill="#513829" stroke="#30231b" strokeWidth="3" />
      <ArmoredFinger x={25} y={17} angle={-16} length={51} width={15} />
      <ArmoredFinger x={48} y={2} angle={-7} length={55} width={16} />
      <ArmoredFinger x={76} y={8} angle={3} length={48} width={16} />
      <ArmoredFinger x={99} y={29} angle={12} length={34} width={14} />
      <ArmoredFinger x={9} y={63} angle={-37} length={32} width={15} />
      <g stroke="#61431b" strokeWidth="2" strokeLinejoin="round">
        <path
          d="m25 57 15-4 15-8 14 5 12-7 17 9-3 26-12 36-20 13-27-16-12-29z"
          fill="var(--armor)"
        />
        <path d="m32 67 15-4 12 5 18-7 15 2-5 19-12 21-15 12-20-17-10-21z" fill="var(--armor)" />
        <path d="m37 103 22 14 23-14 4 34-24 5-32-4z" fill="var(--armor)" />
        <path d="m36 110 22 13 24-14m-47 11 24 12 23-10" fill="none" />
        <path d="m34 71 9 13 1 10m39-23-8 10-1 11" fill="none" stroke="#fff0a2" />
      </g>
      <Stones />
    </>
  );
}

interface HandSkin {
  /** 장갑 그림. `id`는 ThemedHandArt가 정의한 그라디언트·클립의 접두어다 */
  Glove: ComponentType<{ id: string }>;
  /** 내려치기 준비 중인 근육 팔 위에 얹는 장식 */
  armDetail: ReactNode;
}

const HAND_SKINS: Record<SkinId<'hand'>, HandSkin> = {
  'hand-arcade': {
    Glove: SpiderGlove,
    armDetail: (
      <g transform="translate(60 92) scale(1.12)">
        <SpiderMark />
      </g>
    ),
  },
  'hand-frost': {
    Glove: Gauntlet,
    armDetail: (
      <g transform="translate(22 50) scale(.66)">
        <Stones />
      </g>
    ),
  },
  'hand-panther': {
    Glove: PantherGlove,
    armDetail: (
      <path d="m36 95 20-18 24 18-23 15z" fill="#3b304d" stroke="#ba75ff" strokeWidth="3" />
    ),
  },
  'hand-pirate': {
    Glove: PirateGlove,
    armDetail: <path d="m22 120 47 5-3 13-44-4z" fill="#da3438" stroke="#f5ba47" strokeWidth="3" />,
  },
};

export function EquippedArmDetail({ skin }: { skin?: string }) {
  return skinEntry(HAND_SKINS, skin)?.armDetail ?? null;
}

export function ThemedHandArt({ skin, children }: { skin: string; children?: ReactNode }) {
  const id = useId();
  const { Glove } = skinEntry(HAND_SKINS, skin) ?? HAND_SKINS['hand-frost'];
  return (
    <svg
      className="themed-hand-art"
      data-glove={skin}
      viewBox="0 0 112 144"
      aria-hidden="true"
      focusable="false"
      style={{ '--armor': `url(#${id}-metal)` } as CSSProperties}
    >
      <defs>
        <clipPath id={id + '-shape'}>
          <path d={glove} />
        </clipPath>
        <linearGradient
          id={id + '-metal'}
          x1=".05"
          y1=".05"
          x2=".96"
          y2=".88"
          gradientUnits="objectBoundingBox"
        >
          <stop stopColor="#fff3af" />
          <stop offset=".27" stopColor="#e5ab44" />
          <stop offset=".45" stopColor="#ae671e" />
          <stop offset=".68" stopColor="#ffd578" />
          <stop offset="1" stopColor="#935419" />
        </linearGradient>
        <linearGradient id={id + '-cloth'} x2="1" y2=".72">
          <stop stopColor="#fb4b47" />
          <stop offset=".55" stopColor="#e52336" />
          <stop offset="1" stopColor="#91142b" />
        </linearGradient>
      </defs>
      <Glove id={id} />
      <path className="themed-injury-tint" d={glove} fill="#f3262e" />
      {children}
    </svg>
  );
}
