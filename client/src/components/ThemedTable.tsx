import { useId, type ComponentType } from 'react';
import type { SkinId } from '@nlmlio/shared';
import defaultTable from '../assets/game/table.png';
import { MysticPortal, SakuraNight } from './ExtraTableArt';
import { skinEntry } from './skin-props';
import '../styles/themed-table.css';

function LeagueArena({ id }: { id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-red`} x2=".8" y2="1">
          <stop stopColor="#fb6a48" />
          <stop offset=".54" stopColor="#cc403c" />
          <stop offset="1" stopColor="#802d3e" />
        </linearGradient>
        <linearGradient id={`${id}-silver`} x2=".6" y2="1">
          <stop stopColor="#eee7da" />
          <stop offset=".65" stopColor="#c4c9d5" />
          <stop offset="1" stopColor="#8d9bb2" />
        </linearGradient>
        <pattern id={`${id}-dots`} width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="1.2" fill="#1c2033" opacity=".27" />
        </pattern>
        <clipPath id={`${id}-field`}>
          <ellipse cx="300" cy="258" rx="278" ry="230" />
        </clipPath>
      </defs>
      <ellipse
        cx="300"
        cy="273"
        rx="295"
        ry="246"
        fill="#171925"
        stroke="#11121c"
        strokeWidth="5"
      />
      <ellipse
        cx="300"
        cy="258"
        rx="292"
        ry="242"
        fill="#383d4d"
        stroke="#798299"
        strokeWidth="4"
      />
      <g clipPath={`url(#${id}-field)`}>
        <path d="M15 16h570v250H15Z" fill={`url(#${id}-red)`} />
        <path d="M15 257h570v245H15Z" fill={`url(#${id}-silver)`} />
        <path
          d="m47 182 181-135 22 1L31 213zm24 12L267 46h13L73 204zm289 285 195-149-3 21-154 115z"
          fill="#fff"
          opacity=".14"
        />
        <ellipse
          cx="300"
          cy="258"
          rx="258"
          ry="211"
          fill="none"
          stroke="#fff7e7"
          strokeWidth="2.5"
          opacity=".53"
        />
        <ellipse cx="300" cy="258" rx="278" ry="230" fill={`url(#${id}-dots)`} />
        <path d="M12 243h576v30H12Z" fill="#202536" />
        <path d="M16 244h568" stroke="#faf0d1" strokeWidth="3" />
        <path d="M16 273h568" stroke="#5e6170" strokeWidth="2" />
        <circle cx="300" cy="258" r="73" fill="#202536" stroke="#968c87" strokeWidth="3" />
        <circle cx="300" cy="258" r="54" fill="#c0c7d0" stroke="#070f20" strokeWidth="6" />
        <circle cx="300" cy="258" r="40" fill="#f7efdb" stroke="#8790a1" strokeWidth="3" />
      </g>
      <ellipse cx="300" cy="258" rx="278" ry="230" fill="none" stroke="#111522" strokeWidth="6" />
      {[false, true].map((flip) => (
        <g key={String(flip)} transform={flip ? 'translate(600 0) scale(-1 1)' : undefined}>
          <path d="m64 131 14-19 10 1-15 19zm18-18 11-14 9 1-11 14z" fill="#ffc956" />
          <path d="m78 399 8 9 9-1-8-9zm15 14 8 7h9l-8-8z" fill="#59667b" />
        </g>
      ))}
      <g transform="translate(300 75)" stroke="#4a2c29" strokeLinejoin="round" strokeWidth="3">
        <path
          d="m-21 15-20-35 12 5 17 18q12-5 24 0l18-20 13-6-20 39q3 12-5 17-16 8-31 0-9-5-8-18z"
          fill="#ffd453"
        />
        <path d="m-41-20 15 6-7 5zm84-3-8 17-7-5z" fill="#2e2531" />
        <path d="M-10 13h1m18 0h1m-13 7q3 3 6 0" fill="none" strokeLinecap="round" />
        <path d="m-19 19 5 1m28 0 5-1" stroke="#ef604a" strokeWidth="5" strokeLinecap="round" />
      </g>
    </>
  );
}

function GrandLine({ id }: { id: string }) {
  return (
    <>
      <defs>
        <radialGradient id={`${id}-sea`} cx=".42" cy=".36" r=".82">
          <stop stopColor="#61919a" />
          <stop offset=".55" stopColor="#416c77" />
          <stop offset="1" stopColor="#243f4a" />
        </radialGradient>
        <pattern id={`${id}-waves`} width="30" height="22" patternUnits="userSpaceOnUse">
          <path
            d="m3 11 4 2 4-2m9 6 3 1 3-1"
            fill="none"
            stroke="#eadbb3"
            opacity=".23"
            strokeWidth="1.2"
          />
        </pattern>
        <clipPath id={`${id}-sea-edge`}>
          <ellipse cx="300" cy="258" rx="275" ry="229" />
        </clipPath>
        <g id={`${id}-island`} strokeLinejoin="round">
          <path
            d="m-36 7 9-9 1-7 11-1 7-10 11 5 6 9 15 1 12 8-9 8-15-1-11 7-16-4-9 1z"
            fill="#b4a780"
            stroke="#c9c3a0"
            strokeWidth="8"
          />
          <path
            d="m-36 7 9-9 1-7 11-1 7-10 11 5 6 9 15 1 12 8-9 8-15-1-11 7-16-4-9 1z"
            fill="#a3986a"
            stroke="#514e3b"
            strokeWidth="2"
          />
          <path
            d="m-18 6 9-15 6 8 4-6 11 12-12-3-7-5z"
            fill="#566846"
            stroke="#445442"
            strokeWidth="1.2"
          />
        </g>
      </defs>
      <ellipse
        cx="300"
        cy="273"
        rx="295"
        ry="246"
        fill="#302720"
        stroke="#171e22"
        strokeWidth="4"
      />
      <ellipse
        cx="300"
        cy="258"
        rx="292"
        ry="242"
        fill="#594431"
        stroke="#a6804d"
        strokeWidth="4"
      />
      <ellipse
        cx="300"
        cy="258"
        rx="282"
        ry="235"
        fill="#c6a370"
        stroke="#e3c08b"
        strokeDasharray="3 6"
        strokeWidth="5"
      />
      <ellipse cx="300" cy="258" rx="275" ry="229" fill={`url(#${id}-sea)`} />
      <g clipPath={`url(#${id}-sea-edge)`}>
        <ellipse cx="300" cy="258" rx="275" ry="229" fill={`url(#${id}-waves)`} />
        <g fill="none" stroke="#f1dfb3" opacity=".24">
          <ellipse cx="300" cy="258" rx="140" ry="235" />
          <ellipse cx="300" cy="258" rx="220" ry="235" />
          <path d="M10 245q290-57 580 0M25 145q275-65 550 0M30 356q270-50 540 0M302 24v470" />
        </g>
        <path
          d="M51 360C123 263 194 349 262 242S409 234 454 139Q484 94 552 90"
          fill="none"
          stroke="#274755"
          strokeWidth="15"
          opacity=".7"
        />
        <path
          d="M51 360C123 263 194 349 262 242S409 234 454 139Q484 94 552 90"
          fill="none"
          stroke="#e9c08a"
          strokeWidth="2.5"
          strokeDasharray="6 6"
          strokeLinecap="round"
        />
        <use href={`#${id}-island`} transform="translate(108 206) rotate(-12) scale(1.3)" />
        <use href={`#${id}-island`} transform="translate(461 141) rotate(18)" />
        <use href={`#${id}-island`} transform="translate(155 381) rotate(23) scale(.82)" />
        <use href={`#${id}-island`} transform="translate(484 345) rotate(-26) scale(.88)" />
        <path
          d="m445 129 14 19m-14-2 16-15"
          fill="none"
          stroke="#a84337"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <text
          x="313"
          y="407"
          textAnchor="middle"
          transform="rotate(-9 313 407)"
          fontFamily="Georgia,serif"
          fontStyle="italic"
          fontSize="17"
          letterSpacing="4"
          fill="#d9cc9d"
        >
          Grand Line
        </text>
        <g transform="translate(104 290)" stroke="#cbb88c" strokeWidth="1.7">
          <circle r="25" fill="#335158" />
          <circle r="20" fill="none" strokeDasharray="1 4" />
          <path d="m0-37 6 29 23 8-23 5-6 26-6-26-24-5 24-8z" fill="#f2d8a1" />
          <path
            d="m0-37 0 37 6-8zm29 37H0l6 5zM0 31V0l-6 5zM-30 0H0l-6-8z"
            fill="#785c46"
            stroke="none"
          />
          <circle r="4" fill="#424637" />
        </g>
        <g transform="translate(300 95)" strokeLinecap="round" strokeLinejoin="round">
          <g stroke="#2e2827" strokeWidth="12">
            <path d="m-32-14 63 43m-61 0 60-43" />
          </g>
          <g stroke="#f3deb2" strokeWidth="6">
            <path d="m-32-14 63 43m-61 0 60-43" />
            <path d="m-36-15 6-3m57 51 6-6m-66 0 6 5m53-50 6 4" />
          </g>
          <path
            d="M-22 0c0-23 44-23 44 0 0 13-7 17-12 19v8q-10 6-20 0v-8C-16 17-22 12-22 0Z"
            fill="#f3e5c9"
            stroke="#292928"
            strokeWidth="3"
          />
          <g fill="#282927">
            <ellipse cx="-10" cy="4" rx="6.5" ry="7.5" />
            <ellipse cx="10" cy="4" rx="6.5" ry="7.5" />
            <path d="m0 11-3 5h6z" />
          </g>
          <path d="M-9 21q9 5 18 0m-12 2v5m6-5v5" fill="none" stroke="#433b35" strokeWidth="1.4" />
          <path
            d="M-22-8q1-25 18-25 19-4 27 18l-1 8z"
            fill="#e8bd66"
            stroke="#493522"
            strokeWidth="2.7"
          />
          <path d="m-20-14 41-3 2 6-44 5z" fill="#bc4934" />
          <path
            d="M-35-7q30-3 69-9l1 5q-29 9-69 9z"
            fill="#eac77b"
            stroke="#493522"
            strokeWidth="2.2"
          />
        </g>
      </g>
    </>
  );
}

/** 테이블 그림의 크기(px). 스킨 그림도 같은 좌표계로 그린다 */
const TABLE_SIZE = { width: 600, height: 530 };

const TABLE_ART: Record<SkinId<'table'>, ComponentType<{ id: string }>> = {
  'table-lagoon': LeagueArena,
  'table-midnight': GrandLine,
  'table-mystic': MysticPortal,
  'table-sakura': SakuraNight,
};

export function ThemedTable({ skin, className }: { skin?: string; className?: string }) {
  const id = useId().replace(/:/g, '');
  const Art = skinEntry(TABLE_ART, skin);
  if (!Art) return <img className={className} src={defaultTable} {...TABLE_SIZE} alt="" />;
  return (
    <svg
      className={`themed-table ${className ?? ''}`}
      data-table-skin={skin}
      viewBox={`0 0 ${TABLE_SIZE.width} ${TABLE_SIZE.height}`}
      {...TABLE_SIZE}
      aria-hidden="true"
      focusable="false"
    >
      <Art id={id} />
    </svg>
  );
}
