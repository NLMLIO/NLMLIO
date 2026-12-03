import { BELL_SHELL_KEYS, SkillId } from '@nlmlio/shared';
import type { CardFace, GameView, PlayerView, RankingEntry } from './game-view';
import type { SkillSlotView } from './skill/skill-view';

/**
 * 게임 엔진·소켓이 붙기 전까지 화면을 확인하는 미리보기 데이터.
 * Figma NLML_design 「03 · 게임」 섹션의 화면 9개와 같은 상태를 담는다.
 */

const card = (fruit: CardFace['fruit'], count: CardFace['count']): CardFace => ({ fruit, count });

function player(
  id: string,
  nickname: string,
  color: PlayerView['color'],
  deckCount: number,
  topCard: CardFace | null,
  extra: Partial<PlayerView> = {},
): PlayerView {
  return { id, nickname, color, deckCount, topCard, state: 'active', isTurn: false, ...extra };
}

const ROOM_NAME = '점심 내기 한판';

const slot = (skillId: SkillSlotView['skillId']): SkillSlotView => ({ skillId, usable: true });
const EMPTY_SLOT: SkillSlotView = { skillId: null, usable: true };

const MY_TURN: GameView = {
  roomName: ROOM_NAME,
  players: [
    player('me', '과일왕', 'lime', 14, card('STRAWBERRY', 3), { isTurn: true }),
    player('p1', '딸기러버', 'strawberry', 18, card('LIME', 2)),
    player('p2', '바나나킥', 'banana', 9, card('STRAWBERRY', 4)),
    player('p3', '자두씨', 'plum', 15, card('PLUM', 1)),
  ],
  myPhase: 'turn',
  pileCount: 0,
  bell: { kind: 'idle' },
  log: [
    {
      kind: 'chat',
      id: 'l1',
      nickname: '딸기러버',
      color: 'strawberry',
      text: '방금 그거 5개 아니었어?',
    },
    { kind: 'event', id: 'l2', tone: 'success', nickname: '딸기러버', text: '종 성공 · +6장' },
    { kind: 'chat', id: 'l3', nickname: '바나나킥', color: 'banana', text: '손 빠르네' },
    { kind: 'system', id: 'l4', text: '자두씨 차례 → 과일왕 차례' },
    { kind: 'chat', id: 'l5', nickname: '자두씨', color: 'plum', text: 'ㅠㅠ' },
  ],
};

const SPECTATING: GameView = {
  roomName: ROOM_NAME,
  players: [
    player('me', '과일왕', 'lime', 0, null, { state: 'out' }),
    player('p1', '딸기러버', 'strawberry', 27, card('STRAWBERRY', 1), { isTurn: true }),
    player('p2', '바나나킥', 'banana', 0, null, { state: 'out' }),
    player('p3', '자두씨', 'plum', 29, card('LIME', 4), { emote: 'ㅠㅠ' }),
  ],
  myPhase: 'spectating',
  pileCount: 1,
  bell: { kind: 'idle' },
  banner: {
    tone: 'danger',
    messages: ['카드를 모두 잃어 탈락했어요 · 4위로 기록됩니다', '끝날 때까지 관전할 수 있어요'],
  },
  log: [
    { kind: 'event', id: 'l1', tone: 'danger', nickname: '과일왕', text: '카드 0장 · 탈락' },
    { kind: 'chat', id: 'l2', nickname: '자두씨', color: 'plum', text: 'ㅠㅠ' },
    { kind: 'system', id: 'l3', text: '딸기러버 차례' },
  ],
};

export const PREVIEW_SCENES = {
  /** 05B · 게임 시작 · 카드 분배 */
  dealing: {
    roomName: ROOM_NAME,
    players: [
      player('me', '과일왕', 'lime', 14, null),
      player('p1', '딸기러버', 'strawberry', 14, null),
      player('p2', '바나나킥', 'banana', 14, null),
      player('p3', '자두씨', 'plum', 14, null),
    ],
    myPhase: 'first',
    pileCount: 0,
    bell: { kind: 'countdown', value: 3 },
    banner: {
      tone: 'accent',
      messages: ['게임 시작! 카드 56장을 14장씩 나눴어요', '첫 차례는 과일왕'],
    },
    log: [
      { kind: 'system', id: 'l1', text: '게임을 시작합니다 · 카드 14장씩 분배' },
      { kind: 'chat', id: 'l2', nickname: '딸기러버', color: 'strawberry', text: '긴장된다' },
      { kind: 'chat', id: 'l3', nickname: '바나나킥', color: 'banana', text: '손 풀었음' },
      { kind: 'system', id: 'l4', text: '첫 차례 과일왕' },
    ],
  },
  /** 06 · 게임 · 내 차례 */
  'my-turn': MY_TURN,
  /** 15 · 게임 · 다른 사람 차례 · 이모티콘 · 연결 끊김 */
  'others-turn': {
    roomName: ROOM_NAME,
    players: [
      player('me', '과일왕', 'lime', 12, card('BANANA', 2)),
      player('p1', '딸기러버', 'strawberry', 16, card('LIME', 2), { emote: '!!' }),
      player('p2', '바나나킥', 'banana', 8, card('BANANA', 3), {
        state: 'offline',
        offlineSeconds: 21,
      }),
      player('p3', '자두씨', 'plum', 14, card('PLUM', 1), { isTurn: true }),
    ],
    myPhase: 'waiting',
    turnNickname: '자두씨',
    pileCount: 4,
    bell: { kind: 'idle' },
    log: [
      { kind: 'chat', id: 'l1', nickname: '과일왕', color: 'lime', text: '바나나 2장 냈어요' },
      { kind: 'system', id: 'l2', text: '바나나킥님 연결 끊김 · 30초 대기' },
      { kind: 'chat', id: 'l3', nickname: '딸기러버', color: 'strawberry', text: '!!' },
      { kind: 'system', id: 'l4', text: '과일왕 차례 → 자두씨 차례' },
    ],
  },
  /** 18 · 게임 · 2인 배치 */
  'two-players': {
    roomName: ROOM_NAME,
    players: [
      player('me', '과일왕', 'lime', 23, card('LIME', 2), { isTurn: true }),
      player('p1', '딸기러버', 'strawberry', 25, card('LIME', 3)),
    ],
    myPhase: 'turn',
    pileCount: 0,
    bell: { kind: 'idle' },
    log: [
      { kind: 'chat', id: 'l1', nickname: '딸기러버', color: 'strawberry', text: '1:1이다' },
      { kind: 'system', id: 'l2', text: '딸기러버 차례 → 과일왕 차례' },
    ],
  },
  /** 19 · 게임 · 6인 배치 */
  'six-players': {
    roomName: ROOM_NAME,
    players: [
      player('me', '과일왕', 'lime', 8, card('PLUM', 3), { isTurn: true }),
      player('p1', '딸기러버', 'strawberry', 9, card('BANANA', 1)),
      player('p2', '바나나킥', 'banana', 7, card('PLUM', 2)),
      player('p3', '자두씨', 'plum', 10, card('STRAWBERRY', 2), { emote: 'GG' }),
      player('p4', '번개손', 'white', 11, card('BANANA', 4)),
      player('p5', '라임라임', 'lime', 0, null, { state: 'out' }),
    ],
    myPhase: 'turn',
    pileCount: 0,
    bell: { kind: 'idle' },
    log: [
      { kind: 'event', id: 'l1', tone: 'danger', nickname: '라임라임', text: '카드 0장 · 탈락' },
      { kind: 'chat', id: 'l2', nickname: '자두씨', color: 'plum', text: 'GG' },
      { kind: 'system', id: 'l3', text: '번개손 차례 → 과일왕 차례' },
    ],
  },
  /** 07A · 종 판정 · 성공 */
  'bell-success': {
    roomName: ROOM_NAME,
    players: [
      player('me', '과일왕', 'lime', 13, card('STRAWBERRY', 1)),
      player('p1', '딸기러버', 'strawberry', 28, card('LIME', 2), {
        outcome: { tone: 'win', label: 'WIN +10' },
      }),
      player('p2', '바나나킥', 'banana', 9, card('STRAWBERRY', 2)),
      player('p3', '자두씨', 'plum', 15, card('LIME', 3)),
    ],
    myPhase: 'judging',
    pileCount: 0,
    bell: { kind: 'success' },
    banner: {
      tone: 'accent',
      messages: ['딸기러버 종 성공! 라임 2 + 3 = 5', '테이블 6장 + 보관 4장 = +10장'],
    },
    verdict: {
      tone: 'success',
      ringer: { nickname: '딸기러버', color: 'strawberry' },
      formula: '라임 2 + 3 = 5',
      detail: '테이블 카드 6장 + 종 아래 보관 4장 · +10장 획득',
    },
    log: [
      { kind: 'chat', id: 'l1', nickname: '자두씨', color: 'plum', text: '라임 3장' },
      { kind: 'event', id: 'l2', tone: 'success', nickname: '딸기러버', text: '종 성공 · +10장' },
      { kind: 'chat', id: 'l3', nickname: '바나나킥', color: 'banana', text: '손 빠르네' },
    ],
  },
  /** 07B · 종 판정 · 오발 */
  // 오발 벌칙(FUNC-005-08, 2026-11-04 첨부 명세): 바나나킥이 다른 생존 플레이어에게 1장씩 주고 테이블 전체는 종 아래로 간다.
  'bell-misfire': {
    roomName: ROOM_NAME,
    players: [
      player('me', '과일왕', 'lime', 15, null),
      player('p1', '딸기러버', 'strawberry', 18, null),
      player('p2', '바나나킥', 'banana', 2, null, {
        outcome: { tone: 'misfire', label: '오발' },
      }),
      player('p3', '자두씨', 'plum', 13, null),
    ],
    myPhase: 'judging',
    pileCount: 8,
    bell: { kind: 'misfire' },
    verdict: {
      tone: 'misfire',
      ringer: { nickname: '바나나킥', color: 'banana' },
      formula: '딸기 4 · 바나나 3 · 자두 1',
      detail: '다른 플레이어 3명에게 1장씩 · 테이블 4장은 모두 종 아래로',
    },
    log: [
      { kind: 'chat', id: 'l1', nickname: '바나나킥', color: 'banana', text: '바나나 2장' },
      {
        kind: 'event',
        id: 'l2',
        tone: 'danger',
        nickname: '바나나킥',
        text: '오발 · 상대에게 3장 · 테이블 4장 보관',
      },
      { kind: 'chat', id: 'l3', nickname: '딸기러버', color: 'strawberry', text: 'ㅋㅋ' },
    ],
  },
  /** 16 · 게임 · 탈락 후 관전 */
  spectating: SPECTATING,
  /** 21 · 게임 · 스킬 선택 (시작 시와 3라운드마다) */
  'skill-pick': {
    ...MY_TURN,
    skills: {
      slots: [slot(SkillId.TIME_STOP), EMPTY_SLOT, EMPTY_SLOT],
      pick: {
        role: 'player',
        round: 4,
        pickNo: 2,
        candidates: [SkillId.SPIT, SkillId.DORMAMMU, SkillId.RAT],
        chosenCandidate: 2,
        placedSlot: 1,
        declined: false,
        secondsLeft: 7,
        progress: { done: 2, total: 3 },
      },
    },
  },
  /** 21-1 · 게임 · 스킬 선택 · 관전자 */
  'skill-pick-spectator': {
    ...SPECTATING,
    skills: {
      slots: [EMPTY_SLOT, EMPTY_SLOT, EMPTY_SLOT],
      pick: {
        role: 'spectator',
        round: 1,
        pickNo: 1,
        candidates: [SkillId.SPIT, SkillId.RUSSIAN_ROULETTE, SkillId.SPIT],
        chosenCandidate: 1,
        placedSlot: 0,
        declined: false,
        secondsLeft: 7,
        progress: { done: 1, total: 2 },
      },
    },
  },
  /** (시안 없음) 스킬 선택 · 보유 칸이 가득 찬 상태: 바꿀 칸을 고르거나 받지 않는다(009-03) */
  'skill-pick-full': {
    ...MY_TURN,
    skills: {
      slots: [slot(SkillId.TIME_STOP), slot(SkillId.SPIT), slot(SkillId.RAT)],
      pick: {
        role: 'player',
        round: 10,
        pickNo: 4,
        candidates: [SkillId.HACK, SkillId.RESET, SkillId.MINE],
        chosenCandidate: null,
        placedSlot: null,
        declined: false,
        secondsLeft: 9,
        progress: { done: 0, total: 3 },
      },
    },
  },
  /** 24 · 스킬 사용 · 침 뱉기 알림(모두의 화면 위쪽에 1.6초) */
  'skill-cast': {
    ...MY_TURN,
    skills: {
      slots: [slot(SkillId.TIME_STOP), slot(SkillId.SPIT), slot(SkillId.RAT)],
    },
    skillCasts: [
      {
        key: 1,
        caster: '자두씨',
        casterId: 'p1',
        skillId: SkillId.SPIT,
        target: '과일왕',
        targetId: 'me',
      },
    ],
  },
  /** (시안 없음) 대상 지정 스킬을 골라 좌석을 누르기 기다리는 중 */
  'skill-target': {
    ...MY_TURN,
    skills: {
      slots: [slot(SkillId.TIME_STOP), slot(SkillId.SPIT), slot(SkillId.RAT)],
    },
    targeting: {
      slot: 1,
      skillId: SkillId.SPIT,
      targetIds: ['p1', 'p2', 'p3'],
    },
  },
  /** M10 · 반짝반짝한 카드: 1번 금색(p1) · 2번 무지개(p2) · 3번 우주(나) 카드가 테이블에 놓인 모습 */
  'skill-gilded': {
    ...MY_TURN,
    players: MY_TURN.players.map((entry) =>
      entry.topCard && ['me', 'p1', 'p2'].includes(entry.id)
        ? {
            ...entry,
            topCard: {
              ...entry.topCard,
              gilded: true,
              ...(entry.id === 'me' ? { sparkle: 3 as const } : {}),
              ...(entry.id === 'p2' ? { sparkle: 2 as const } : {}),
            },
          }
        : entry,
    ),
    skills: {
      slots: [slot(SkillId.SPARKLE_CARD), EMPTY_SLOT, EMPTY_SLOT],
    },
    skillCasts: [
      {
        key: 2,
        caster: '과일왕',
        casterId: 'p1',
        skillId: SkillId.SPARKLE_CARD,
        target: null,
        targetId: null,
      },
    ],
  },
  /** M04 · 종 옮기기: 종이 옮겨졌고 새 키(K)로만 친다 */
  'skill-bell-move': {
    ...MY_TURN,
    skills: { slots: [slot(SkillId.BELL_MOVE), EMPTY_SLOT, EMPTY_SLOT] },
    skillCasts: [
      {
        key: 3,
        caster: '자두씨',
        casterId: 'p1',
        skillId: SkillId.BELL_MOVE,
        target: null,
        targetId: null,
      },
    ],
    bellMove: { position: 0, key: 'K', locked: false },
  },
  /** M15 · 과일 6개 카드: 테이블에 놓인 6개짜리 특수 카드 */
  'skill-six-card': {
    ...MY_TURN,
    players: MY_TURN.players.map((entry) =>
      entry.id === 'me' && entry.topCard
        ? { ...entry, topCard: { fruit: 'STRAWBERRY' as const, count: 6 as const, special: true } }
        : entry,
    ),
    skills: { slots: [slot(SkillId.SIX_FRUIT_CARD), EMPTY_SLOT, EMPTY_SLOT] },
    skillCasts: [
      {
        key: 4,
        caster: '과일왕',
        casterId: 'p1',
        skillId: SkillId.SIX_FRUIT_CARD,
        target: null,
        targetId: null,
      },
    ],
  },
  /** M02 · 시간 정지: 다른 사람이 쓴 동안 내 화면 */
  'skill-time-stop': {
    ...MY_TURN,
    myPhase: 'waiting',
    skills: { slots: [slot(SkillId.TIME_STOP), EMPTY_SLOT, EMPTY_SLOT] },
    skillCasts: [
      {
        key: 5,
        caster: '자두씨',
        casterId: 'p1',
        skillId: SkillId.TIME_STOP,
        target: null,
        targetId: null,
      },
    ],
    timeStop: { caster: '자두씨', byMe: false, seconds: 2 },
    frozen: 'time-stop',
  },
  /** M02 · 시간 정지: 내가 쓴 동안 내 화면(나만 움직일 수 있다) */
  'skill-time-stop-mine': {
    ...MY_TURN,
    skills: { slots: [EMPTY_SLOT, EMPTY_SLOT, EMPTY_SLOT] },
    skillCasts: [
      {
        key: 6,
        caster: '과일왕',
        casterId: 'p1',
        skillId: SkillId.TIME_STOP,
        target: null,
        targetId: null,
      },
    ],
    timeStop: { caster: '과일왕', byMe: true, seconds: 3 },
  },
  /** 24 · 침 뱉기 · 맞은 사람 화면 */
  'skill-spit-hit': {
    ...MY_TURN,
    skills: { slots: [slot(SkillId.TIME_STOP), slot(SkillId.SPIT), slot(SkillId.RAT)] },
    skillCasts: [
      {
        key: 7,
        caster: '자두씨',
        casterId: 'p1',
        skillId: SkillId.SPIT,
        target: '과일왕',
        targetId: 'me',
      },
    ],
    spits: [{ key: 7, layer: 0 }],
  },
  /** 침 뱉기를 연속으로 세 번 맞아 겹친 화면 */
  'skill-spit-stacked': {
    ...MY_TURN,
    spits: [
      { key: 21, layer: 0 },
      { key: 22, layer: 1 },
      { key: 23, layer: 2 },
    ],
  },
  /** M05 · 아마테라스: 대상 좌석이 검은 불꽃에 휩싸인 모두의 화면 */
  'skill-amaterasu': {
    ...MY_TURN,
    players: MY_TURN.players.map((entry) =>
      entry.id === 'p1' ? { ...entry, burning: true } : entry,
    ),
    skills: { slots: [slot(SkillId.AMATERASU), EMPTY_SLOT, EMPTY_SLOT] },
    skillCasts: [
      {
        key: 8,
        caster: '과일왕',
        casterId: 'p1',
        skillId: SkillId.AMATERASU,
        target: '딸기러버',
        targetId: 'me',
      },
    ],
  },
  /** M05 · 아마테라스: 내가 걸렸을 때 내 화면(카드도 종도 못 한다) */
  'skill-burned': {
    ...MY_TURN,
    myPhase: 'waiting',
    players: MY_TURN.players.map((entry) =>
      entry.id === 'me' ? { ...entry, burning: true } : entry,
    ),
    skills: { slots: [EMPTY_SLOT, EMPTY_SLOT, EMPTY_SLOT] },
    skillCasts: [
      {
        key: 9,
        caster: '자두씨',
        casterId: 'p1',
        skillId: SkillId.AMATERASU,
        target: '과일왕',
        targetId: 'me',
      },
    ],
    frozen: 'amaterasu',
  },
  /** 숫자 바꾸기: 내 카드의 과일 개수가 1 늘어 모두에게 보인다 */
  'skill-number-shift': {
    ...MY_TURN,
    players: MY_TURN.players.map((entry) =>
      entry.id === 'me' && entry.topCard
        ? { ...entry, topCard: { fruit: 'STRAWBERRY' as const, count: 4 as const, boosted: true } }
        : entry,
    ),
    skills: { slots: [slot(SkillId.NUMBER_SHIFT), EMPTY_SLOT, EMPTY_SLOT] },
    skillCasts: [
      {
        key: 10,
        caster: '과일왕',
        casterId: 'p1',
        skillId: SkillId.NUMBER_SHIFT,
        target: null,
        targetId: null,
      },
    ],
  },
  /** 종 부수기: 종이 부서져 돌아올 때까지 아무도 종을 못 친다 */
  'skill-bell-break': {
    ...MY_TURN,
    skills: { slots: [slot(SkillId.TIME_STOP), EMPTY_SLOT, EMPTY_SLOT] },
    skillCasts: [
      {
        key: 11,
        caster: '자두씨',
        casterId: 'p1',
        skillId: SkillId.BELL_BREAK,
        target: null,
        targetId: null,
      },
    ],
    bellBreak: true,
  },
  /** 해킹: 내 종 치기 키가 바뀌었다(나에게만 보인다) */
  'skill-hacked': {
    ...MY_TURN,
    skills: { slots: [EMPTY_SLOT, EMPTY_SLOT, EMPTY_SLOT] },
    skillCasts: [
      {
        key: 12,
        caster: '자두씨',
        casterId: 'p1',
        skillId: SkillId.HACK,
        target: '과일왕',
        targetId: 'me',
      },
    ],
    hackKey: 'F',
  },
  /** 종 야바위: 종이 4개로 늘어나고 종마다 단축키가 있다 */
  'skill-shell-game': {
    ...MY_TURN,
    shell: { keys: [...BELL_SHELL_KEYS], seconds: 7 },
    skills: { slots: [EMPTY_SLOT, EMPTY_SLOT, EMPTY_SLOT] },
  },
  'skill-rat-waiting': {
    ...MY_TURN,
    pileCount: 5,
    rat: { key: 1, phase: 'waiting', cardCount: 5 },
  },
  'skill-rat': {
    ...MY_TURN,
    pileCount: 0,
    rat: { key: 2, phase: 'stolen', cardCount: 5, recipientId: 'me' },
  },
  'skill-rat-crushed': {
    ...MY_TURN,
    pileCount: 5,
    rat: { key: 3, phase: 'crushed', cardCount: 5 },
    ratDeath: { key: 3, cause: 'crushed' },
    bellBreak: true,
    skillCasts: [
      {
        key: 13,
        caster: '자두씨',
        casterId: 'p1',
        skillId: SkillId.BELL_BREAK,
        target: null,
        targetId: null,
      },
    ],
  },
  /** 지뢰 폭발: 맞게 친 종에서 지뢰가 터지는 연출과 판정 화면 */
  'skill-mine-blast': {
    ...MY_TURN,
    myPhase: 'judging',
    pileCount: 6,
    blast: { key: 1 },
    verdict: {
      tone: 'misfire',
      ringer: { nickname: '딸기러버', color: 'strawberry' },
      title: '지뢰 폭발!',
      formula: '테이블 카드를 종 아래에 보관해요',
      detail: '성공도 오발도 아니에요 · 카드 6장이 모두 종 아래로',
    },
  },
  /** 러시안 룰렛 실탄: 내가 맞은 순간의 연출과 판정 화면 */
  'skill-roulette-hit': {
    ...MY_TURN,
    myPhase: 'judging',
    pileCount: 7,
    // 판정 장면의 미리보기는 좌석 id를 1부터 다시 매긴다(1이 나)
    shot: { key: 1, fired: 'live', target: '1' },
    verdict: {
      tone: 'misfire',
      ringer: { nickname: '과일왕', color: 'lime' },
      title: '탕! 실탄!',
      formula: '리볼버에서 실탄이 나왔어요',
      detail: '성공도 오발도 아니에요 · 카드 7장이 모두 종 아래로',
    },
  },
  /** 러시안 룰렛: 관전자가 종 위에 올려 둔 리볼버(공포탄 5 · 실탄 1) */
  'skill-roulette': {
    ...MY_TURN,
    pileCount: 5,
    skills: { slots: [EMPTY_SLOT, EMPTY_SLOT, EMPTY_SLOT] },
    revolver: { blanks: 5, live: 1 },
    skillCasts: [
      {
        key: 14,
        caster: '관전자',
        casterId: '99',
        skillId: SkillId.RUSSIAN_ROULETTE,
        target: null,
        targetId: null,
      },
    ],
  },
  'skill-hand-smash': {
    ...MY_TURN,
    players: MY_TURN.players.map((entry) => ({
      ...entry,
      smashed: entry.id === 'me' ? (3 as const) : undefined,
    })),
    smashed: 3,
    skillCasts: [
      {
        key: 15,
        caster: '딸기러버',
        casterId: 'p1',
        skillId: SkillId.HAND_SMASH,
        target: '과일왕',
        targetId: 'me',
      },
    ],
  },
  /** 종 옮기기 3연타: 종이 화면 밖으로 날아가 보이지 않는다(부서진 게 아니라 못 친다) */
  'skill-bell-fling': {
    ...MY_TURN,
    skills: { slots: [EMPTY_SLOT, EMPTY_SLOT, EMPTY_SLOT] },
    skillCasts: [
      {
        key: 30,
        caster: '자두씨',
        casterId: 'p1',
        skillId: SkillId.BELL_MOVE,
        target: null,
        targetId: null,
      },
    ],
    bellBreak: true,
    bellFlung: true,
  },
  /** 종 야바위 중 종 부수기: 가짜 종 셋이 깨지고 진짜 종 하나만 남는다 */
  'skill-shell-break': {
    ...MY_TURN,
    skills: { slots: [EMPTY_SLOT, EMPTY_SLOT, EMPTY_SLOT] },
    skillCasts: [
      {
        key: 31,
        caster: '자두씨',
        casterId: 'p1',
        skillId: SkillId.BELL_BREAK,
        target: null,
        targetId: null,
        shellBroken: true,
      },
    ],
    shellBreak: { key: 31 },
  },
  /** 종 부수기로 종 위 리볼버가 함께 부서진다(지뢰가 터질 때도 같은 잔해) */
  'skill-revolver-wreck': {
    ...MY_TURN,
    pileCount: 5,
    skills: { slots: [EMPTY_SLOT, EMPTY_SLOT, EMPTY_SLOT] },
    skillCasts: [
      {
        key: 32,
        caster: '자두씨',
        casterId: 'p1',
        skillId: SkillId.BELL_BREAK,
        target: null,
        targetId: null,
        revolverBroken: true,
      },
    ],
    bellBreak: true,
    revolverWreck: { key: 32, delay: 0.3 },
  },
  /** 룰렛 실탄을 무지개 반사로 튕겼다: 총이 대신 맞아 부서지고, 종은 평소처럼 판정한다 */
  'skill-roulette-reflect': {
    ...MY_TURN,
    myPhase: 'judging',
    pileCount: 0,
    // 판정 장면의 미리보기는 좌석 id를 1부터 다시 매긴다(1이 나)
    shot: { key: 2, fired: 'reflected', target: '1' },
    revolverWreck: { key: 2, delay: 0.9, reflected: true },
    verdict: {
      tone: 'success',
      ringer: { nickname: '과일왕', color: 'lime' },
      title: '실탄 반사!',
      formula: '딸기 2 + 딸기 3 = 5',
      detail: '실탄을 튕겨 냈고 종은 평소처럼 판정해요',
    },
  },
  /** 해킹 2번: 종 키(F)에 더해 카드 내기 키(J)도 바뀐다(나에게만 보인다) */
  'skill-hacked-stacked': {
    ...MY_TURN,
    skills: { slots: [EMPTY_SLOT, EMPTY_SLOT, EMPTY_SLOT] },
    skillCasts: [
      {
        key: 33,
        caster: '자두씨',
        casterId: 'p1',
        skillId: SkillId.HACK,
        target: '과일왕',
        targetId: 'me',
      },
    ],
    hackKey: 'F',
    hackPlayKey: 'K',
  },
  /** 안해: 스킬 알림이 뜨고 화면의 모든 것이 사방으로 날아간다(그 뒤 게임이 처음부터 다시 시작) */
  'skill-reset': {
    ...MY_TURN,
    skills: { slots: [EMPTY_SLOT, EMPTY_SLOT, EMPTY_SLOT] },
    skillCasts: [
      {
        key: 34,
        caster: '자두씨',
        casterId: 'p1',
        skillId: SkillId.RESET,
        target: null,
        targetId: null,
      },
    ],
    resetting: { key: 34 },
  },
  /** 22 · 게임 · 스킬 슬롯 */
  'skill-slots': {
    ...MY_TURN,
    skills: { slots: [slot(SkillId.TIME_STOP), slot(SkillId.SPIT), slot(SkillId.RAT)] },
  },
} satisfies Record<string, GameView>;

/** 08 · 게임 결과 · 최종 순위 */
export const PREVIEW_RANKING: RankingEntry[] = [
  { rank: 1, nickname: '과일왕', color: 'lime', isMe: true },
  { rank: 2, nickname: '딸기러버', color: 'strawberry', isMe: false },
  { rank: 3, nickname: '자두씨', color: 'plum', isMe: false },
  { rank: 4, nickname: '바나나킥', color: 'banana', isMe: false },
];

export type PreviewScene = keyof typeof PREVIEW_SCENES | 'result';
