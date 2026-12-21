import { ThemedBell } from '../../components/ThemedBell';
import { THEMED_BELL_IMAGES } from '../../assets/game/themed-bell-images';
import { skinEntry } from '../../components/skin-props';
import type { RevolverPublic } from '@nlmlio/shared';
import bellIcon from '../../assets/game/bell.svg';
import bellMisfireIcon from '../../assets/game/bell-misfire.svg';
import bellSuccessIcon from '../../assets/game/bell-success.svg';
import arcadeBlaster from '../../assets/skills/arcade-blaster.svg';
import type { CSSProperties } from 'react';
import { BrokenBell } from './skill/SkillMotion';
import { bellCenter, BELL_CENTER, type BellMoveView, type BellState } from './game-view';

interface BellProps {
  skin?: string;
  state: BellState;
  pileCount: number;
  disabled: boolean;
  onRing: (bell?: number) => void;
  /** 종 옮기기 진행 중이면 옮겨진 자리와 새 키 */
  moved?: BellMoveView;
  /** 종 부수기 효과가 유지 중인지 */
  broken?: boolean;
  breakStrike?: number;
  /** 종 옮기기 연타로 종이 화면 밖으로 날아가 보이지 않는다(부서진 것과 달리 파편도 없다) */
  flung?: boolean;
  /** 해킹당했으면 새 종 치기 키 */
  hackKey?: string;
  /** 종 야바위 중이면 종마다의 단축키(번호 순서)와 남은 시간 */
  shell?: { keys: string[]; seconds: number };
  /** 종 부수기가 야바위 가짜 종을 부쉈다: 네 종이 깨지고 하나만 남는 연출을 띄우는 동안의 키 */
  shellBreak?: number;
  /** 러시안 룰렛: 종 위에 올려 둔 리볼버의 남은 탄. 없으면 비워 둔다 */
  revolver?: RevolverPublic;
}

/** 종 야바위의 네 종(2×2). 부수기로 깨지는 동안 세 개는 부서지고 한 개만 남는다 */
const SHELL_BELLS = [0, 1, 2, 3];

/** 테이블 가운데 종과 종 아래 보관 스택 수. 판정 결과에 따라 라임(정답)·핑크(오발) 링이 켜진다 */
export function Bell({
  skin = '',
  state,
  pileCount,
  disabled,
  onRing,
  moved,
  broken,
  breakStrike,
  flung = false,
  hackKey,
  shell: activeShell,
  shellBreak,
  revolver,
}: BellProps) {
  const themeImage = skinEntry(THEMED_BELL_IMAGES, skin);
  const shell = broken ? undefined : activeShell;
  const center = bellCenter(moved, !!shell);
  const keyChip = hackKey ?? moved?.key;
  const glow = state.kind === 'success' || state.kind === 'misfire' ? state.kind : null;
  const icon =
    glow === 'success' ? bellSuccessIcon : glow === 'misfire' ? bellMisfireIcon : bellIcon;
  // 부서졌거나 날아간 종: 위에 올려 둔 리볼버도 함께 사라진다
  const gone = !!broken || flung;
  return (
    <div
      className={`bell${shell ? ' has-shell' : ''}${moved && !shell ? ' is-moved' : ''}${broken ? ' is-broken' : ''}${flung ? ' is-flung' : ''}`}
      style={
        moved
          ? ({
              '--bell-dx': `${center.x - BELL_CENTER.x}px`,
              '--bell-dy': `${center.y - BELL_CENTER.y}px`,
            } as CSSProperties)
          : undefined
      }
    >
      {revolver && !gone && (
        <div
          className="bell-revolver"
          role="status"
          aria-label={`리볼버 · 공포탄 ${revolver.blanks}발, 실탄 ${revolver.live}발`}
        >
          <img key={revolver.blanks} src={arcadeBlaster} alt="" />
          <span>
            공포탄 <b>{revolver.blanks}</b> · 실탄 <b className="live">{revolver.live}</b>
          </span>
        </div>
      )}
      {pileCount > 0 && (
        <div className="bell-storage" aria-hidden="true">
          {Array.from({ length: Math.min(pileCount, 3) }, (_, index) => (
            <span
              key={index}
              style={{
                transform: `rotate(${index * 7 - 7}deg) translate(${index * 3}px, ${index * 3}px)`,
              }}
            />
          ))}
        </div>
      )}
      {shell && (
        <div className="bell-shell" role="group" aria-label={`종 야바위 ${shell.seconds}초`}>
          {shell.keys.map((key, index) => (
            <button
              key={key}
              type="button"
              className="bell-shell-bell"
              aria-label={`${key}번 종`}
              aria-keyshortcuts={key}
              disabled={disabled}
              onClick={() => onRing(index)}
            >
              {themeImage ? <ThemedBell skin={skin} /> : <img src={bellIcon} alt="" />}
              <kbd>{key}</kbd>
            </button>
          ))}
          <p className="bell-shell-time" role="timer">
            종 야바위 · {shell.seconds}초
          </p>
        </div>
      )}
      {!shell && shellBreak !== undefined && (
        // 가짜 종 세 개는 깨져 흩어지고 진짜 종 하나만 제자리에 남는다(어느 것이 진짜인지는 서버만 안다)
        <div
          key={`shell-break-${shellBreak}`}
          className="bell-shell is-breaking"
          aria-hidden="true"
        >
          {SHELL_BELLS.map((index) => (
            <span
              key={index}
              className="bell-shell-bell"
              data-fate={index === shellBreak % SHELL_BELLS.length ? 'spared' : 'broken'}
            >
              {themeImage ? <ThemedBell skin={skin} /> : <img src={bellIcon} alt="" />}
            </span>
          ))}
        </div>
      )}
      <button
        type="button"
        className={glow ? 'bell-button glow' : 'bell-button'}
        data-verdict={glow}
        aria-label="종 누르기"
        aria-keyshortcuts={keyChip ?? 'Space'}
        disabled={disabled || !!shell}
        onClick={() => onRing()}
      >
        {broken ? (
          <BrokenBell
            key={breakStrike ?? 'broken'}
            strike={breakStrike !== undefined}
            image={themeImage}
          />
        ) : flung ? (
          // 날아가는 종도 꾸민 종 그대로 날아간다
          themeImage ? (
            <ThemedBell skin={skin} className="bell-flung" />
          ) : (
            <img className="bell-flung" src={icon} alt="" />
          )
        ) : themeImage ? (
          <ThemedBell skin={skin} />
        ) : (
          <img src={icon} alt="" />
        )}
      </button>
      {state.kind === 'countdown' && (
        <div className="bell-countdown" role="timer" aria-label={`${state.value}초 뒤 시작`}>
          {state.value}
        </div>
      )}
      {state.kind === 'last-chance' && !gone && (
        <p className="bell-last-chance" role="timer">
          마지막 종 기회 <b>{state.value}s</b>
        </p>
      )}
      <p className="bell-pile" aria-label={`종 아래 보관 카드 ${pileCount}장`}>
        보관 <span>{pileCount}장</span>
      </p>
    </div>
  );
}
