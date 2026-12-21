import type { CSSProperties } from 'react';
import { SPIT_COVER_MS, SPIT_DRIP_MS, skillById, SkillId } from '@nlmlio/shared';
import { GRADE_STYLE } from './skill-view';
import { RAT_DEATH_MESSAGES, SMASHED_MESSAGES } from '../game-view';
import type { RatDeathCause, TimeStopView } from '../game-view';

const hintStyle = (skillId: SkillId): CSSProperties =>
  ({ '--grade': GRADE_STYLE[skillById(skillId).grade].color }) as CSSProperties;

/** 시간 정지(FUNC-009-05): 화면 전체가 청회색이 되고, 시작 연출이 끝나면 5초 카운트가 뜬다. 쓴 사람만 움직일 수 있다 */
export function SkillTimeStop({ stop }: { stop: TimeStopView }) {
  return (
    <div
      className={`time-stop${stop.byMe ? ' is-mine' : ''}`}
      role="status"
      aria-label={`시간 정지 ${stop.seconds}초`}
    >
      <p className="time-stop-count">{stop.seconds}</p>
      <p className="time-stop-label">시간 정지!</p>
      <p className="time-stop-sub">
        {stop.byMe ? '지금은 나만 카드를 낼 수 있어요' : `${stop.caster} 님만 움직일 수 있어요`}
      </p>
    </div>
  );
}

/**
 * 침 뱉기를 맞은 사람의 화면(FUNC-009-05): 침이 화면을 가리고 있다가 끝나기 3초 전부터 흘러내린다(`draining`).
 * 조작은 막지 않고(pointer-events 없음) 판정·카드에는 영향이 없다. 연속으로 맞으면 하나씩 겹쳐 그리고
 * (`layer`마다 자리를 어긋나게), 언제 흘러내리기 시작할지는 스토어가 정한 끝 시각으로 정해진다
 * (플레이어의 침은 시간이 쌓여 한꺼번에, 관전자의 침은 각자 제 시간에).
 */
export function SkillSpit({ layer, draining = false }: { layer: number; draining?: boolean }) {
  return (
    <div
      className={`spit${draining ? ' is-draining' : ''}`}
      aria-hidden="true"
      style={{ '--spit-drip': `${SPIT_DRIP_MS}ms` } as CSSProperties}
    >
      <div className="spit-layer" style={{ transform: SPIT_LAYERS[layer % SPIT_LAYERS.length] }}>
        {SPIT_BLOBS.map((blob, index) => (
          <span
            key={index}
            className="spit-blob"
            style={{ left: blob.x, top: blob.y, width: blob.w, height: blob.h }}
          >
            <i className="spit-shine" />
          </span>
        ))}
        {SPIT_DRIPS.map((drip, index) => (
          <span
            key={index}
            className="spit-drip"
            style={{ left: drip.x, top: drip.y, height: drip.h, animationDelay: drip.delay }}
          />
        ))}
      </div>
    </div>
  );
}

/** 침을 맞은 내 화면의 안내(겹쳐 맞아도 하나만 띄운다) */
export function SkillSpitHint() {
  return (
    <p className="skill-hint spit-hint" style={hintStyle(SkillId.SPIT)} role="status">
      <b>으악!</b>
      <span>
        {`${SPIT_COVER_MS / 1000}초 동안 가려지고, ${SPIT_DRIP_MS / 1000}초 동안 흘러내려요`}
      </span>
    </p>
  );
}

/** 아마테라스에 걸린 내 화면: 다음 종 판정까지 카드도 종도 못 한다 */
export function SkillBurnedHint() {
  return (
    <p className="skill-hint burned-hint" style={hintStyle(SkillId.AMATERASU)} role="status">
      <b>아마테라스</b>
    </p>
  );
}

/** 손 개 쌔게 내려치기를 맞은 내 화면: 풀릴 때까지 회복 단계에 맞는 안내를 계속 띄운다 */
export function SkillSmashedHint({ stage }: { stage: 1 | 2 | 3 }) {
  return (
    <p className="skill-hint smashed-hint" style={hintStyle(SkillId.HAND_SMASH)} role="status">
      <b>{SMASHED_MESSAGES[stage]}</b>
    </p>
  );
}

/** 내가 보낸 쥐가 죽은 이유. 쥐를 보낸 본인 화면에만 잠깐 뜬다 */
export function SkillRatDeathHint({ cause }: { cause: RatDeathCause }) {
  return (
    <p className="skill-hint rat-death-hint" style={hintStyle(SkillId.RAT)} role="status">
      <b>{RAT_DEATH_MESSAGES[cause]}</b>
    </p>
  );
}

/** 침 덩어리: 보드(1100×900) 안의 자리와 크기. 시안 24의 배치를 따른다 */
const SPIT_BLOBS = [
  { x: 300, y: 225, w: 380, h: 300 },
  { x: 640, y: 177, w: 190, h: 150 },
  { x: 560, y: 335, w: 330, h: 260 },
  { x: 180, y: 417, w: 240, h: 190 },
  { x: 420, y: 505, w: 260, h: 190 },
  { x: 760, y: 457, w: 160, h: 130 },
];
/** 겹친 침마다 좌우를 뒤집고 옮겨 빈 곳까지 덮는다 */
const SPIT_LAYERS = [
  'none',
  'translate(-40px, -130px) scaleX(-1)',
  'translate(170px, 70px) scale(0.95)',
  'translate(-210px, 20px) scale(1.05)',
  'translate(60px, 150px) scaleX(-1)',
];
const SPIT_DRIPS = [
  { x: 250, y: 575, h: 120, delay: '0ms' },
  { x: 360, y: 545, h: 90, delay: '150ms' },
  { x: 470, y: 505, h: 200, delay: '60ms' },
  { x: 610, y: 580, h: 130, delay: '240ms' },
  { x: 700, y: 560, h: 105, delay: '90ms' },
  { x: 820, y: 560, h: 145, delay: '180ms' },
];
