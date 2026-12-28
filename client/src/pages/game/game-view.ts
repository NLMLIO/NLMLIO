import type { EquippedCosmetics, Fruit, SkillId } from '@nlmlio/shared';
import type { SkillsView } from './skill/skill-view';

/**
 * 게임 화면이 그리는 상태. 서버가 확정해 보낸 값을 그대로 담는 그릇이고, 여기서 규칙을 계산하지 않는다.
 * 서버 스냅샷(shared GameSnapshot)은 `to-game-view.ts`가 이 모양으로 옮겨 담는다.
 */

/** 내가 보낸 쥐가 죽은 이유: 종 부수기의 주먹, 상대의 지뢰, 내가 깐 지뢰 */
export type RatDeathCause = 'crushed' | 'mined' | 'own-mine';
export const RAT_DEATH_MESSAGES: Record<RatDeathCause, string> = {
  crushed: '주먹에 깔려 쥐새끼가 죽었습니다',
  mined: '상대가 설치한 지뢰에 쥐새끼가 터져 죽었습니다',
  'own-mine': '내가 설치한 지뢰에 쥐새끼가 터져 죽었습니다',
};

/** 손 개 쌔게 내려치기를 맞은 본인 화면에 풀릴 때까지 계속 보이는 단계별 안내 */
export const SMASHED_MESSAGES: Record<1 | 2 | 3, string> = {
  3: '너무 두려워서 종을 칠 수가 없다',
  2: '손이 너무 아파 종을 칠 수 없다',
  1: '손이 아직 뜨겁다',
};

/** 아바타·채팅 닉네임 색. 과일 이름(디자인 토큰)이나 대기실과 같은 회원 색(#hex) */
export type PlayerColor = 'strawberry' | 'banana' | 'lime' | 'plum' | 'white' | `#${string}`;

export interface CardFace {
  fruit: Fruit;
  /** 6은 과일 6개 카드(스킬)뿐이다 */
  count: 1 | 2 | 3 | 4 | 5 | 6;
  /** 과일 6개 카드: 판정이 나면 성공·오발과 상관없이 사라진다 */
  special?: boolean;
  /** 숫자 바꾸기로 과일 개수가 1 늘었다(`count`는 늘어난 값) */
  boosted?: boolean;
  /** 반짝반짝한 카드(꾸미기). 판정으로 옮겨지면 사라진다 */
  gilded?: boolean;
  /** 겹쳐 쓴 반짝반짝한 카드: 2 무지개, 3 우주 */
  sparkle?: 2 | 3;
}

/**
 * 종 판정 직후 플레이어 슬롯 아래에 붙는 결과 배지.
 * win: 종 성공(WIN +10) / misfire: 오발(오발 −1) / receive: 카드를 받은 사람(+1)
 */
export interface SeatOutcome {
  tone: 'win' | 'misfire' | 'receive';
  label: string;
}

export interface PlayerView {
  cosmetics?: EquippedCosmetics;
  id: string;
  nickname: string;
  color: PlayerColor;
  deckCount: number;
  /** 자기 앞 테이블의 맨 위 카드. 아직 안 냈거나 관전자면 null */
  topCard: CardFace | null;
  /** 실제 테이블 카드 장수. 첫 카드는 겹침 없이 그린다. */
  tableCount?: number;
  /** active: 플레이 중 / out: 탈락·이탈(관전자) / offline: 연결 끊김 유예 중 */
  state: 'active' | 'out' | 'offline';
  /** offline일 때 화면에 보여 줄 남은 유예 시간(초). 모르면 비워 둔다 */
  offlineSeconds?: number;
  isTurn: boolean;
  /** 아마테라스: 검은 불꽃에 휩싸여 다음 판정까지 카드·종이 불가 */
  burning?: boolean;
  /** 손 개 쌔게 내려치기를 맞은 손의 회복 단계(3 빨강 → 1 거의 회복). 맞지 않았으면 비워 둔다 */
  smashed?: 1 | 2 | 3;
  /** 차례인 사람의 남은 턴 시간(초, FUNC-005-15) */
  turnSeconds?: number;
  /** 맨 위 카드가 바뀔 때마다 달라지는 값. 바뀌면 카드 뒤집기 애니메이션을 다시 튼다 */
  cardKey?: number;
  /** 맨 위 카드를 서버가 대신 냈으면 '자동' 표시 */
  autoPlayed?: boolean;
  /** 방금 보낸 감정표현 이모티콘 */
  emote?: string;
  emoteKey?: number;
  outcome?: SeatOutcome;
}

/**
 * 하단 내 상태 바.
 * turn: 내 차례 / first: 시작 카운트다운 중이고 첫 차례가 나 / waiting: 다른 사람 차례 /
 * judging: 종 판정 표시 중 / spectating: 탈락·이탈 후 관전
 */
export type MyPhase = 'turn' | 'first' | 'waiting' | 'judging' | 'spectating';

export type BellState =
  | { kind: 'idle' }
  | { kind: 'countdown'; value: number }
  | { kind: 'last-chance'; value: number }
  | { kind: 'success' }
  | { kind: 'misfire' };

export interface Verdict {
  title?: string;
  tone: 'success' | 'misfire';
  ringer: { nickname: string; color: PlayerColor };
  /** 판정 근거. 예: "라임 2 + 3 = 5", "딸기 4 · 바나나 3 · 자두 1" */
  formula: string;
  detail: string;
}

export interface Banner {
  tone: 'accent' | 'danger';
  messages: string[];
}

export type LogEntry =
  | {
      kind: 'chat';
      id: string;
      nickname: string;
      color: PlayerColor;
      text: string;
      spectator?: boolean;
    }
  | { kind: 'event'; id: string; tone: 'success' | 'danger'; nickname: string; text: string }
  | { kind: 'system'; id: string; text: string };

export interface RatView {
  key: number;
  phase: 'waiting' | 'stolen' | 'crushed' | 'missed' | 'mined';
  cardCount: number;
  /** 성공 결과는 카드를 실제로 받은 본인에게만 전송된다. */
  recipientId?: string;
}

export interface GameView {
  roomName: string;
  /** 자리 순서(시계 방향). 첫 번째가 나이고 화면 아래에 앉는다 */
  players: PlayerView[];
  /** false면 첫 번째 자리는 처음부터 관전한 나라서 테이블 카드 자리를 그리지 않는다 */
  selfSeated?: boolean;
  spectators?: {
    id: string;
    nickname: string;
    cosmetics?: EquippedCosmetics;
    emote?: string;
    emoteKey?: number;
  }[];
  myPhase: MyPhase;
  /** 지금 차례인 플레이어 닉네임(waiting일 때 표시) */
  turnNickname?: string;
  /** 내 차례의 남은 시간(초) */
  myTurnSeconds?: number;
  /** 종 아래 보관 스택 카드 수 */
  pileCount: number;
  bell: BellState;
  banner?: Banner;
  verdict?: Verdict;
  log: LogEntry[];
  /** 스킬 슬롯과 선택 창(FUNC-009). 스킬이 없는 화면은 비워 둔다 */
  skills?: SkillsView;
  rat?: RatView;
  /** 내가 보낸 쥐가 방금 죽었다(보낸 본인에게만, 잠깐) */
  ratDeath?: { key: number; cause: RatDeathCause };
  /** 내 손이 부서졌다: 라운드가 끝나거나 단계(3→1)가 풀릴 때까지 종을 칠 수 없다 */
  smashed?: 1 | 2 | 3;
  /** 러시안 룰렛: 종 위에 올려 둔 리볼버의 남은 탄 */
  glint?: number;
  knocked?: { key: number; target: string };
  /** `reflected`: 실탄을 맞은 사람이 무지개 반사로 튕겨 총이 대신 부서진다 */
  shot?: { key: number; fired: 'blank' | 'live' | 'reflected'; target: string };
  /** 방금 리볼버가 부서졌다(종 부수기·지뢰·무지개 반사): 종 위 잔해 연출 */
  revolverWreck?: { key: number; delay: number; reflected?: boolean };
  /** 종 야바위 중 종 부수기로 가짜 종이 부서졌다(진짜 종만 남는다): 4개 종이 깨지는 연출 */
  shellBreak?: { key: number };
  /** 종이 종 옮기기 연타로 화면 밖으로 날아가 안 보인다(부서진 게 아니다) */
  bellFlung?: boolean;
  /** 해킹을 2번 이상 당했을 때 J 대신 쓰는 새 카드 내기 키(나에게만 보인다). 다음 판정까지 */
  hackPlayKey?: string;
  /** 안해: 화면의 모든 것이 사방으로 날아가는 중. 끝나면 게임이 처음부터 다시 시작한다 */
  resetting?: { key: number };
  /** 방금 지뢰가 터졌다: 종 위 폭발 연출 */
  blast?: { key: number };
  revolver?: { blanks: number; live: number };
  /** 방금 쓴 스킬 알림(화면 위쪽, 1.6초) */
  skillCasts?: SkillCastView[];
  /** 대상 지정 중: 누를 수 있는 좌석 */
  targeting?: SkillTargeting;
  /** 종 옮기기가 진행 중이면 옮겨진 종의 자리와 새 키 */
  bellMove?: BellMoveView;
  /** 시간 정지 중 */
  timeStop?: TimeStopView;
  /** 종 부수기 효과 유지 여부 */
  bellBreak?: boolean;
  /** 종 야바위 중: 종마다의 단축키(순서가 종 번호)와 남은 시간 */
  shell?: { keys: string[]; seconds: number };
  /** 해킹당했을 때 Space 대신 쓰는 새 종 치기 키(나에게만 보인다). 다음 판정까지 */
  hackKey?: string;
  /** 내가 지금 카드·종을 못 한다(시간 정지 중 쓴 사람이 아님, 또는 아마테라스) */
  frozen?: 'time-stop' | 'amaterasu';
  /** 침 뱉기를 맞았다: 내 화면이 가려졌다가 흘러내린다 */
  spits?: { key: number; layer: number; draining?: boolean }[];
}

export interface TimeStopView {
  caster: string;
  /** 시작 연출 중이다(5초 카운트는 연출이 끝난 뒤부터 센다) */
  intro?: boolean;
  /** 내가 쓴 사람이다(나만 움직일 수 있다) */
  byMe: boolean;
  /** 남은 시간(초) */
  seconds: number;
}

export interface BellMoveView {
  /** 옮겨 간 자리(0~3) */
  position: number;
  /** 새 종 치기 키(Space 대신). 예: 'K' */
  key: string;
  /** 옮겨지는 중이라 종 입력을 무시하는 동안 */
  locked: boolean;
}

export interface SkillCastView {
  /** 새 알림마다 달라지는 값. 바뀌면 알림 애니메이션을 다시 튼다 */
  key: number;
  caster: string;
  /** 쓴 사람의 좌석 id(PlayerView.id). 자리가 없는 관전자면 그 id */
  casterId: string;
  skillId: SkillId;
  /** 대상 한 명을 지정했으면 그 닉네임, 아니면 null(전원·나에게) */
  target: string | null;
  /** 대상의 좌석 id. 대상이 없으면 null */
  targetId: string | null;
  /** 무지개 반사로 막아 낸 사람들의 닉네임(막은 순서). 있으면 target은 마지막으로 반사를 맞은 사람이다 */
  reflectedBy?: string[];
  reflectedById?: string[];
  /** 종 부수기가 야바위 가짜 종을 부쉈다 / 리볼버를 부쉈다 */
  shellBroken?: true;
  revolverBroken?: true;
}

export interface SkillTargeting {
  slot: number;
  skillId: SkillId;
  /** 대상으로 고를 수 있는 플레이어 id(PlayerView.id) */
  targetIds: string[];
}

export interface RankingEntry {
  rank: number;
  nickname: string;
  color: PlayerColor;
  isMe: boolean;
  departed?: boolean;
}

export const FRUIT_NAMES: Record<Fruit, string> = {
  STRAWBERRY: '딸기',
  BANANA: '바나나',
  LIME: '라임',
  PLUM: '자두',
};

/** 디자인 기준 게임 화면 크기(px). 이 좌표계로 그린 뒤 창 크기에 맞춰 통째로 줄이거나 키운다 */
export const SCREEN_WIDTH = 1440;
export const SCREEN_HEIGHT = 900;

/** 보드(채팅 패널 왼쪽)의 폭. 높이는 화면과 같다 */
export const BOARD_WIDTH = 1100;

/** 보드 안의 테이블 중심과 자리 배치 반지름 */
export const TABLE_CENTER = { x: 550, y: 440 };
export const BELL_CENTER = { x: 550, y: 443 };
const BELL_OFFSETS = [
  { x: 150, y: -125 },
  { x: -150, y: -125 },
  { x: 150, y: 125 },
  { x: -150, y: 125 },
];

export function bellCenter(moved?: BellMoveView, shell = false) {
  if (!moved || shell) return BELL_CENTER;
  const offset = BELL_OFFSETS[moved.position % BELL_OFFSETS.length];
  return { x: BELL_CENTER.x + offset.x, y: BELL_CENTER.y + offset.y };
}

const SEAT_RADIUS = { x: 420, y: 330 };
const CARD_RADIUS = { x: 180, y: 180 };

export interface SeatPlacement {
  /** 플레이어 슬롯(아바타·닉네임·카드 수) 중심 */
  seat: { x: number; y: number };
  /** 테이블 위쪽 자리는 배지가 붙어도 테이블 카드를 가리지 않게 슬롯을 위로 늘린다 */
  seatGrowsUp: boolean;
  /** 테이블 카드 중심 */
  card: { x: number; y: number };
  /** 테이블 카드가 앉은 사람 쪽을 바라보도록 돌리는 각도 */
  rotation: number;
  /** 카드를 돌려도 그림자가 화면 기준 오른쪽 아래에 떨어지도록 카드 안쪽 좌표로 바꾼 방향 */
  shadow: { x: number; y: number };
}

/** 내 자리를 맨 아래(90°)로 두고 인원수만큼 시계 방향으로 같은 간격을 둔다 */
export function seatPlacements(playerCount: number, spectating = false): SeatPlacement[] {
  return Array.from({ length: playerCount }, (_, index) => {
    // 관전자에겐 아래쪽 내 자리가 없으므로 반 칸 돌린다. 좌석과 카드 사이의 세로 간격은 플레이어 화면과 같게 유지한다.
    const degrees = 90 + (spectating ? 180 / playerCount : 0) + (index * 360) / playerCount;
    const radians = (degrees * Math.PI) / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const rotation = degrees - 90;
    const turn = (rotation * Math.PI) / 180;
    return {
      seat: {
        x: TABLE_CENTER.x + SEAT_RADIUS.x * cos,
        y: TABLE_CENTER.y + SEAT_RADIUS.y * sin,
      },
      seatGrowsUp: sin < -0.7,
      card: { x: TABLE_CENTER.x + CARD_RADIUS.x * cos, y: TABLE_CENTER.y + CARD_RADIUS.y * sin },
      rotation,
      shadow: { x: Math.cos(turn) + Math.sin(turn), y: Math.cos(turn) - Math.sin(turn) },
    };
  });
}
