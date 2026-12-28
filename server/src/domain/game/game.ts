import {
  ErrorCode,
  GamePlayerStatus,
  GameStatus,
  HAND_SMASH_CARDS_PER_STAGE,
  HAND_SMASH_STAGES,
  HAND_SMASH_WINDOW_MS,
  SKILL_PICK_EVERY,
  ROUND_RESULT_MS,
  TURN_TIME_MS,
} from '@nlmlio/shared';
import type {
  BellBreakPublic,
  BellMovePublic,
  GameAction,
  GameSnapshot,
  EquippedCosmetics,
  SettleGameInput,
  SkillChoice,
  SkillStateEvent,
  RatResult,
  RevolverPublic,
  TimeStopPublic,
} from '@nlmlio/shared';
import {
  BELL_BREAK_MAX_MS,
  BELL_BREAK_MIN_MS,
  BELL_FLING_MAX_MS,
  BELL_FLING_MIN_MS,
  BELL_FLING_STACK,
  HACK_PLAY_KEY_STACK,
  HACK_REROLL_STACK,
  RESET_FLING_MS,
  BELL_MOVE_KEYS,
  BELL_MOVE_MS,
  BELL_MOVE_POSITIONS,
  BELL_SHELL_KEYS,
  BELL_SHELL_MS,
  ROULETTE_BLANKS,
  ROULETTE_LIVE,
  RAT_ESCAPE_MS,
  SPARKLE_MAX_STACK,
  RoomRole,
  TIME_STOP_INTRO_MS,
  TIME_STOP_MS,
  SkillId,
  SkillTiming,
  SkillUser,
  skillById,
} from '@nlmlio/shared';
import { Card, Deck } from '../card/deck';
import { GamePlayer } from '../player/game-player';
import { SkillBook, SkillRuleError } from '../skill/skill-book';
import { pickIndex } from '../skill/skill-roll';
import type { Random } from '../skill/skill-roll';
import type { SkillParticipant } from '../skill/skill-selection';
import { GameSettlement } from './game-settlement';
import { Table } from './table';
import { BellHands } from './bell-hands';

export { TURN_TIME_MS };
/** 지뢰 반짝임·쥐의 최후를 스냅샷에 실어 보내는 시간 */
const BELL_GLINT_VISIBLE_MS = 600;
const RAT_IMPACT_VISIBLE_MS = 1_600;
export interface StartGameInput {
  gameId: string;
  roomCode: string;
  roomName: string;
  players: { userId: number; nickname: string; cosmetics?: EquippedCosmetics }[];
  now: number;
}
export class GameRuleError extends Error {
  constructor(readonly code: ErrorCode) {
    super(code);
  }
}
export interface GameCheckpoint {
  gameId: string;
  roomCode: string;
  status: GameStatus;
  round: number;
  turnUserId: number | null;
  turnSeq: number;
  turnId: number;
  lastPlayAt: number | null;
  roundResumeAt: number | null;
  startedAt: number;
  order: number[];
  out: number[];
  emptied: number[];
  players: {
    userId: number;
    hand: string[];
    table: string[];
    bellSuccess: number;
    bellFail: number;
    reactionSumMs: number;
  }[];
  pile: string[];
}

/** 도르마무: 가장 최근 종 판정이 난 라운드의 첫 카드를 내기 직전의 카드 상태 */
interface RewindPoint {
  hands: Map<number, Card[]>;
  /** 그 라운드의 첫 카드를 내기 직전의 마지막 카드 공개 시각 */
  playedAt: number | null;
  stats: Map<number, ReturnType<GamePlayer['statistics']>>;
  tables: Map<number, Card[]>;
  pile: Card[];
  faces: Map<Card, { shine: number; boosted: boolean }>;
  emptied: number[];
  current: number | null;
  roundNumber: number;
  /** 그 판정이 종 성공으로 센 것이면 되돌릴 때 성공 횟수도 취소한다 */
  counted: boolean;
  /** 판정 때 플레이 중이던 사람들. 판정으로 탈락·이탈이 생기면 되돌릴 수 없다 */
  activeIds: number[];
}

/** 모든 게임 상태 변경은 동기 메서드다. 시간·셔플 결과는 서버 서비스가 전달한다. */
export class Game {
  private readonly players: GamePlayer[];
  private readonly table: Table;
  private bellHands: BellHands | null = null;
  private pile: Card[];
  private readonly out: number[] = [];
  /** 덱을 다 낸 순서. 아무도 낼 카드가 없을 때 마지막에 낸 사람이 이기고, 나머지는 먼저 떨어진 순으로 아래 순위다 */
  private emptied: number[] = [];
  private phase: GameStatus = GameStatus.PLAYING;
  private roundNumber = 1;
  private sequence = 0;
  private turnToken = 1;
  private revision = 1;
  private current: number | null;
  private deadline: number | null;
  private resumeAt: number | null = null;
  private playedAt: number | null = null;
  private endedAt: number | null = null;
  private resolvedSequence = -1;
  private settlementConfirmed = false;
  private clock: number;
  private readonly skills: SkillBook;
  private readonly random: Random;
  /** 게임 시작과 매 세 라운드 종료 때 방 구성원에게 선택을 연다 */
  private skillDue = true;
  /** 스킬 선택 중 멈춘 턴의 남은 시간. 선택이 끝나면 여기서부터 이어 간다 */
  private pausedTurnMs: number | null = null;
  /** 반짝반짝한 카드를 쓴 사람 → 겹쳐 쓴 횟수. 다음에 내는 카드가 그 단계(금색·무지개·우주)가 된다 */
  private readonly sparkle = new Map<number, number>();
  /** 과일 6개 카드를 쓴 사람. 다음에 내는 카드가 같은 과일의 6개 특수 카드가 된다 */
  private readonly sixCard = new Set<number>();
  /** 종 옮기기: 방 전체가 새 자리·새 키로 치는 동안의 상태 */
  private bellMove: BellMovePublic | null = null;
  /** 시간 정지: 쓴 사람만 차례와 상관없이 카드를 낼 수 있고, 나머지는 카드·종이 모두 불가다 */
  private timeStop: TimeStopPublic | null = null;
  /** 아마테라스에 걸린 사람: 다음 종 판정(또는 탈락)까지 카드·종이 불가이고 차례는 건너뛴다 */
  private readonly burning = new Set<number>();
  /** 손 개 쌔게 내려치기: 가장 최근 종 판정을 낸 사람과 쓸 수 있는 마감 시각 */
  private smashWindow: { userId: number; endsAt: number } | null = null;
  /**
   * 손이 부서진 사람 → 라운드가 이어질 때 풀리기까지 더 내야 하는 자기 카드 수(9장에서 시작). 3장 낼 때마다
   * 한 단계씩 회복하며, 0이 되거나 라운드가 끝나면 풀린다. 그동안 종을 칠 수 없다(카드는 낼 수 있다).
   */
  private readonly smashed = new Map<number, number>();
  /** 러시안 룰렛: 종 위의 리볼버에 남은 공포탄 수(실탄은 `ROULETTE_LIVE`발). 없으면 null */
  private revolver: { blanks: number } | null = null;
  /** 지뢰: 다음 종 판정까지, 5개를 맞춰 종을 쳐도 카드가 모두 종 밑으로 간다(성공도 오발도 아니다) */
  /** 지뢰를 깐 사람. 깔려 있지 않으면 null (깐 사람은 공개하지 않는다) */
  private mineBy: number | null = null;
  private bellGlintAt?: number;
  private ratImpact?: GameSnapshot['ratImpact'];
  /** 종 부수기: 종이 돌아올 때까지 아무도 종을 칠 수 없다 */
  private bellBreak: BellBreakPublic | null = null;
  private rat: { userId: number; endsAt: number; cardCount: number } | null = null;
  private readonly ratResults = new Map<number, RatResult>();
  /** 방을 나간 사람. 탈락한 뒤에 나간 사람도 안해로 되살리지 않는다 */
  private readonly left = new Set<number>();
  /** 종 야바위: 종마다의 단축키와 진짜 종의 번호(진짜는 공개하지 않는다) */
  private shell: { endsAt: number; keys: string[]; real: number } | null = null;
  /** 도르마무로 되돌릴 수 있는 상태: 방금 판정이 난 라운드의 첫 카드를 내기 직전 */
  private rewind: RewindPoint | null = null;
  /** 지금 라운드의 첫 카드를 내기 직전 상태. 라운드의 첫 카드를 낼 때 저장하고, 판정이 나면 `rewind`로 넘어간다 */
  private roundStart: RewindPoint | null = null;
  /**
   * 해킹: 걸린 사람 → 같은 라운드에 쌓인 횟수와 Space·J 대신 쓰는 새 키(다음 판정까지, 본인에게만 알린다).
   * 2번부터 카드 내기 키(`playKey`)도 바뀐다.
   */
  private readonly hacked = new Map<
    number,
    { stack: number; bellKey: string; playKey: string | null }
  >();
  /** 종 옮기기를 종이 옮겨져 있는 동안 쓴 횟수. 옮기기가 끝난 뒤 쓰면 1부터 다시 센다 */
  private bellMoveStack = 0;
  /** 안해를 썼다: 이 시각에 게임이 처음부터 다시 시작한다(그 전까지는 연출 중이라 입력이 막힌다) */
  private resetAt: number | null = null;

  private constructor(
    private readonly input: StartGameInput,
    deck: Deck,
    random: Random,
  ) {
    const { hands, remainder } = deck.deal(input.players.length);
    this.players = input.players.map(
      (user, index) => new GamePlayer(user.userId, user.nickname, hands[index], user.cosmetics),
    );
    this.table = new Table(this.players.map((player) => player.userId));
    this.pile = remainder;
    this.current = this.players[0].userId;
    this.deadline = input.now + TURN_TIME_MS;
    this.clock = input.now;
    this.random = random;
    this.skills = new SkillBook(random);
  }

  static create(input: StartGameInput, deck: Deck, random: Random = Math.random): Game {
    if (
      !input.gameId ||
      !/^\d{6}$/.test(input.roomCode) ||
      !input.roomName.trim() ||
      input.players.length < 2 ||
      input.players.length > 6 ||
      input.players.some(
        (user) => !Number.isSafeInteger(user.userId) || user.userId <= 0 || !user.nickname,
      ) ||
      new Set(input.players.map((user) => user.userId)).size !== input.players.length ||
      !Number.isSafeInteger(input.now) ||
      input.now < 0
    )
      throw new Error('Invalid game');
    return new Game(
      { ...input, players: input.players.map((user) => ({ ...user })) },
      deck,
      random,
    );
  }
  get id(): string {
    return this.input.gameId;
  }
  get roomCode(): string {
    return this.input.roomCode;
  }
  get status(): GameStatus {
    return this.phase;
  }
  get turnId(): number {
    return this.turnToken;
  }
  get turnSeq(): number {
    return this.sequence;
  }
  /** 스킬 선택 중에는 턴 타이머가 멈추므로 null */
  get turnDeadline(): number | null {
    return this.skills.selection ? null : this.deadline;
  }
  get turnUserId(): number | null {
    return this.current;
  }
  get userIds(): number[] {
    return this.players.map((player) => player.userId);
  }
  get eliminatedIds(): number[] {
    return [...this.out];
  }
  /** 상태가 바뀔 때마다 오른다. 액션 없이 바뀐 경우(카드 소진 종료)도 서비스가 알아챌 수 있게 공개한다 */
  get version(): number {
    return this.revision;
  }
  has(userId: number): boolean {
    return this.players.some((player) => player.userId === userId);
  }
  canRing(userId: number, sequence: number, now: number = this.clock): boolean {
    if (
      this.phase !== GameStatus.PLAYING ||
      this.skills.selection ||
      this.skillDue ||
      sequence < this.sequence ||
      this.resolvedSequence === sequence ||
      // 판정 결과를 보여 주는 동안은 새 판정을 받지 않는다(도르마무로 되돌린 직후의 빈 테이블 포함).
      (this.resumeAt !== null && now < this.resumeAt)
    )
      return false;
    if (sequence !== this.sequence) throw new GameRuleError(ErrorCode.VALIDATION_FAILED);
    this.activePlayer(userId);
    // 아마테라스에 걸렸거나, 시간 정지 중 쓴 사람이 아니면 종을 칠 수 없다(조용히 무시).
    if (
      this.burning.has(userId) ||
      this.smashed.has(userId) ||
      this.frozenFor(userId, now) ||
      this.bellBrokenAt(now)
    )
      return false;
    return true;
  }

  play(userId: number, turnId: number, now: number, automatic = false): GameAction | null {
    if (turnId < this.turnToken) return null;
    if (this.phase !== GameStatus.PLAYING) throw new GameRuleError(ErrorCode.GAME_ENDED);
    const player = this.activePlayer(userId);
    if (turnId !== this.turnToken) throw new GameRuleError(ErrorCode.VALIDATION_FAILED);
    now = this.time(now);
    this.settleRat(now);
    this.settleReset(now);
    // 안해 연출 중에는 카드를 낼 수 없다(조용히 무시).
    if (this.resetAt !== null) return null;
    // 시간 정지 중에는 쓴 사람만, 차례와 상관없이 카드를 낼 수 있다. 다른 사람은 조용히 무시한다.
    const stopper = this.stopperAt(now);
    if (stopper !== null) {
      if (userId !== stopper || !player.handCount) return null;
    } else if (userId !== this.current) throw new GameRuleError(ErrorCode.NOT_YOUR_TURN);
    // 스킬 선택 중이거나 곧 열릴 예정이면 카드 내기를 무시한다(009-01).
    if (this.skills.selection || this.skillDue) return null;
    // 아마테라스에 걸린 사람은 카드를 낼 수 없다.
    if (this.burning.has(userId)) return null;
    if (this.resumeAt !== null && now < this.resumeAt) return null;
    this.resumeAt = null;
    this.bellHands = null;
    // 이 라운드의 첫 카드를 내기 직전 상태를 도르마무가 돌아갈 곳으로 저장해 둔다.
    this.roundStart ??= this.captureRewind(false);
    let card = player.draw(automatic);
    // 과일 6개 카드: 낼 카드의 과일 그대로 6개짜리 특수 카드로 바뀐다. 원래 카드는 특수 카드가 사라질 때 돌아온다.
    if (this.sixCard.delete(userId)) card = Card.six(card);
    const shine = this.sparkle.get(userId);
    if (shine) card.gild(shine);
    this.sparkle.delete(userId);
    this.table.play(userId, card);
    this.recoverSmashedHand(userId);
    this.sequence++;
    this.playedAt = now;
    if (automatic && player.automaticTurns >= 3) this.remove(player, true);
    // 마지막 카드를 내도 바로 탈락하지 않는다. 차례에서만 빠지고 다음 종 판정까지 종을 칠 수 있다.
    else if (player.handCount === 0) this.markEmptied(userId);
    this.current = this.nextAfter(userId);
    this.newTurn(now);
    this.finishIfNeeded(now);
    this.revision++;
    return { kind: 'card', userId, card: card.face(), automatic };
  }

  ring(userId: number, sequence: number, now: number, bell?: number): GameAction | null {
    const receivedAt = now;
    const eligibleUserIds = this.players
      .filter((player) => player.active)
      .map((player) => player.userId);
    now = this.time(now);
    this.settleRat(now);
    this.settleReset(now);
    if (!this.canRing(userId, sequence, now)) return null;
    const player = this.activePlayer(userId);
    const totals = this.table.totals();
    // 종 야바위 중에는 진짜가 아닌 종(번호를 보내지 않은 것 포함)을 누르면 5개여도 오발이다.
    const fake = this.shellAt(now) !== null && bell !== this.shell!.real;
    const success = !fake && Object.values(totals).some((count) => count === 5);
    // 지뢰: 5개를 맞춰도 터져서 카드가 모두 종 밑으로 간다. 성공도 오발도 아니라 기록·성공 횟수에 넣지 않는다.
    const mined = success && this.mineBy !== null;
    // 러시안 룰렛: 종 위 리볼버의 남은 칸에서 하나가 나온다. 공포탄이면 그 칸만 줄고(종 판정은 그대로 이어진다),
    // 실탄이면 테이블 카드가 모두 종 밑으로 가고 리볼버가 사라진다. 틀리게 친 종의 오발 벌칙은 면제되지 않는다.
    // 지뢰가 터지는 종이면 리볼버도 함께 부서져 발사하지 않는다. 실탄을 맞은 사람이 무지개 반사를 갖고 있으면
    // 반사해서 총이 대신 부서지고, 종 판정은 평소대로 이어진다(실탄으로 치지 않는다).
    let revolver: { fired: 'blank' | 'live' | 'reflected'; blanks: number } | undefined;
    let revolverBroken = false;
    if (this.revolver && mined) {
      this.revolver = null;
      revolverBroken = true;
    } else if (this.revolver) {
      const live = pickIndex(this.random, this.revolver.blanks + ROULETTE_LIVE) < ROULETTE_LIVE;
      if (live) {
        const reflected = this.skills.consumeSkill(userId, SkillId.RAINBOW_REFLECT);
        revolver = { fired: reflected ? 'reflected' : 'live', blanks: this.revolver.blanks };
        this.revolver = null;
      } else {
        this.revolver.blanks--;
        revolver = { fired: 'blank', blanks: this.revolver.blanks };
      }
    }
    const shot = revolver?.fired === 'live';
    // 지뢰가 터지거나, 맞게 친 종에서 실탄이 나오면 성공도 오발도 아니다: 테이블 카드만 종 밑으로 간다.
    // 틀리게 친 종은 실탄이 나와도 평소 오발이다(테이블 카드는 오발 처리로도 종 밑에 간다).
    const collected = mined || (shot && success);
    const won = success && !collected;
    // 도르마무는 종 직전이 아니라 이 라운드의 첫 카드를 내기 전으로 돌아간다(카드를 낸 적이 없으면 지금 상태).
    this.rewind = {
      ...(this.roundStart ?? this.captureRewind(false)),
      counted: won,
    };
    this.roundStart = null;
    if (won) this.skills.countSuccess();
    this.resolvedSequence = sequence;
    if (!collected) player.bell(success, this.playedAt === null ? 0 : now - this.playedAt);
    let movedCards: number;
    const penaltyRecipients: number[] = [];
    if (collected) {
      const cards = this.table.collect();
      this.pile.push(...cards);
      movedCards = cards.length;
    } else if (success) {
      this.finishRat('missed', now);
      const cards = [...this.table.collect(), ...this.pile];
      this.pile = [];
      player.take(cards);
      movedCards = cards.length;
      this.current = userId;
    } else {
      // 오발자를 제외한 생존 플레이어에게 참가 순서대로 1장씩 덱 아래에 준다.
      for (const opponent of this.players) {
        if (!opponent.active || opponent.userId === userId) continue;
        const cards = player.penalty();
        if (!cards.length) break;
        opponent.take(cards);
        penaltyRecipients.push(opponent.userId);
      }
      // 벌칙으로 덱이 떨어진 사람은 마지막에 카드를 «낸» 사람이 아니므로 가장 앞(낮은 순위)에 둔다.
      if (penaltyRecipients.length && player.handCount === 0) this.emptied.unshift(userId);
      const cards = this.table.collect();
      this.pile.push(...cards);
      movedCards = cards.length;
    }
    // 판정이 났다: 테이블에 남은 과일 6개 카드는 성공·오발과 상관없이 사라지고, 원래 카드는 낸 사람에게 돌아온다.
    // 탈락 판정(eliminateEmpty)보다 먼저 돌려줘야 마지막 카드로 낸 사람이 원래 카드를 받아 탈락하지 않는다.
    this.table.discardSpecial();
    this.returnOriginals();
    // 판정이 났으니 라운드가 끝난다: 아마테라스·맞은 손도 풀린다.
    this.burning.clear();
    this.smashed.clear();
    this.hacked.clear();
    this.mineBy = null;
    this.eliminateEmpty();
    // 이 판정을 낸 사람은 2초 동안 다른 플레이어에게 손을 맞을 수 있다.
    this.smashWindow = { userId, endsAt: now + HAND_SMASH_WINDOW_MS };
    if (this.current === null || !this.canPlay(this.current))
      this.current = this.nextAfter(this.current ?? userId);
    this.advanceRound();
    this.newTurn(now);
    this.resumeAt = now + ROUND_RESULT_MS;
    this.bellHands = new BellHands(sequence, receivedAt, this.resumeAt, eligibleUserIds, userId);
    this.deadline = this.resumeAt + TURN_TIME_MS;
    this.finishIfNeeded(now);
    this.revision++;
    return {
      kind: 'bell',
      userId,
      success: won,
      movedCards,
      totals,
      ...(mined ? { mined: true as const } : {}),
      ...(revolver ? { revolver } : {}),
      ...(revolverBroken ? { revolverBroken: true as const } : {}),
      ...(fake ? { fake: true as const } : {}),
      ...(!success && !collected
        ? { penaltyCards: penaltyRecipients.length, penaltyRecipients }
        : {}),
    };
  }

  recordBellHand(userId: number, sequence: number, receivedAt: number): boolean {
    // 종을 칠 수 없는 손(손이 부서짐·아마테라스·시간 정지·종 부서짐)은 접수 순서에도 올리지 않는다.
    if (this.burning.has(userId) || this.smashed.has(userId)) return false;
    if (this.frozenFor(userId, receivedAt) || this.bellBrokenAt(receivedAt)) return false;
    if (!this.bellHands?.add(userId, sequence, receivedAt)) return false;
    this.revision++;
    return true;
  }

  /** 라운드가 끝나기 전에도 맞은 손은 자기 카드를 낼 때마다 회복한다: 3장마다 한 단계, 9장이면 풀린다 */
  private recoverSmashedHand(userId: number): void {
    const left = this.smashed.get(userId);
    if (left === undefined) return;
    if (left <= 1) this.smashed.delete(userId);
    else this.smashed.set(userId, left - 1);
  }

  /**
   * 이미 지난 테이블에 대한 늦은 종 요청인가: 새 카드가 공개돼 순번이 지났거나, 판정은 났는데
   * 손을 올릴 판정도 남아 있지 않다(새 카드가 나오기 전까지는 늦게 눌러도 손이 올라간다).
   */
  isLateBell(sequence: number): boolean {
    if (sequence < this.sequence) return true;
    return this.resolvedSequence === sequence && this.bellHands === null;
  }

  /** 종 야바위가 진행 중이면 그 상태, 끝났으면 null */
  private shellAt(now: number) {
    return this.shell && now < this.shell.endsAt ? this.shell : null;
  }
  private captureRewind(counted: boolean): RewindPoint {
    const tables = this.table.snapshot();
    const faces = new Map<Card, { shine: number; boosted: boolean }>();
    for (const cards of tables.values())
      for (const card of cards) faces.set(card, { shine: card.shineLevel, boosted: card.boosted });
    return {
      hands: new Map(this.players.map((player) => [player.userId, player.cards()])),
      playedAt: this.playedAt,
      stats: new Map(this.players.map((player) => [player.userId, player.statistics()])),
      tables,
      pile: [...this.pile],
      faces,
      emptied: [...this.emptied],
      current: this.current,
      roundNumber: this.roundNumber,
      counted,
      activeIds: this.players.filter((player) => player.active).map((player) => player.userId),
    };
  }
  /** 최소~최대 사이의 시간을 1초 단위로 균등하게 뽑는다(양 끝 포함) */
  private randomDuration(minMs: number, maxMs: number): number {
    return minMs + pickIndex(this.random, (maxMs - minMs) / 1000 + 1) * 1000;
  }

  /** 도르마무를 쓸 수 있나: 판정 결과를 보여 주는 동안이고 판정으로 탈락·이탈이 없었다 */
  private canRewind(now: number): boolean {
    const point = this.rewind;
    if (!point || this.phase !== GameStatus.PLAYING || this.skills.selection) return false;
    if (this.resumeAt === null || now >= this.resumeAt) return false;
    const active = this.players.filter((player) => player.active).map((player) => player.userId);
    return (
      active.length === point.activeIds.length && active.every((id) => point.activeIds.includes(id))
    );
  }
  private rewindRound(now: number): void {
    const point = this.rewind!;
    for (const player of this.players)
      if (player.active)
        player.restore(point.hands.get(player.userId)!, point.stats.get(player.userId)!);
    this.table.restore(point.tables);
    for (const [card, face] of point.faces) {
      if (face.shine) card.gild(face.shine);
      if (face.boosted && card.canBoost) card.boost();
    }
    this.finishRat('missed', now);
    this.pile = [...point.pile];
    this.emptied = [...point.emptied];
    this.current = point.current;
    this.roundNumber = point.roundNumber;
    if (point.counted) this.skills.uncountSuccess();
    this.skillDue = false;
    this.smashWindow = null;
    this.smashed.clear();
    this.rewind = null;
    this.roundStart = null;
    this.playedAt = point.playedAt;
    this.bellHands = null;
    this.sequence++;
    this.newTurn(now);
  }
  /**
   * 안해: 게임을 처음부터 다시 시작한다. 탈락해 관전하던 사람까지 되살려 카드를 다시 섞어 나누고,
   * 나간 사람(이탈했거나, 탈락한 뒤 방을 나간 사람)만 뺀다. 보유 스킬은 모두 사라지고, 처음처럼 스킬 선택을 다시 연다.
   */
  private restart(now: number): void {
    const participants = this.players.filter(
      (player) => player.status !== GamePlayerStatus.DEPARTED && !this.left.has(player.userId),
    );
    const { hands, remainder } = Deck.standard().shuffle(this.random).deal(participants.length);
    participants.forEach((player, index) => player.restart(hands[index]));
    // 되살아난 사람은 탈락 명단에서 뺀다. 이탈한 사람은 그대로 남는다.
    for (const player of participants) {
      const index = this.out.indexOf(player.userId);
      if (index >= 0) this.out.splice(index, 1);
    }
    this.table.clear();
    this.pile = remainder;
    this.emptied = [];
    this.current = participants[0].userId;
    this.roundNumber = 1;
    this.revolver = null;
    this.roundStart = null;
    this.bellHands = null;
    this.sparkle.clear();
    this.sixCard.clear();
    this.burning.clear();
    this.smashed.clear();
    this.smashWindow = null;
    this.hacked.clear();
    this.mineBy = null;
    this.bellMove = null;
    this.bellMoveStack = 0;
    this.resetAt = null;
    this.timeStop = null;
    this.bellBreak = null;
    this.rat = null;
    this.ratImpact = undefined;
    this.bellGlintAt = undefined;
    this.ratResults.clear();
    this.shell = null;
    this.rewind = null;
    this.skills.reset();
    this.skillDue = true;
    this.pausedTurnMs = null;
    this.playedAt = null;
    this.resumeAt = null;
    this.sequence++;
    this.newTurn(now);
  }

  /**
   * 차례 시간이 끝났다. 차례인 사람이 있으면 대신 내고(005-15), 아무도 낼 카드가 없어 종 기회만 주던
   * 중이었다면 마지막으로 카드를 낸 사람을 남기고 게임을 끝낸다. 이때는 액션 없이 상태만 바뀐다.
   */
  timeout(turnId: number, now: number): GameAction | null {
    if (
      this.phase !== GameStatus.PLAYING ||
      this.skills.selection ||
      turnId !== this.turnToken ||
      this.deadline === null ||
      now < this.deadline
    )
      return null;
    if (this.current !== null) return this.play(this.current, turnId, now, true);
    now = this.time(now);
    if (this.settleRat(now) && turnId !== this.turnToken) return null;
    // 종이 부서져 있으면 종 기회도 없으므로 마지막 종 기회를 종이 돌아온 뒤로 미룬다.
    if (this.bellBreak && this.bellBrokenAt(now)) {
      this.deadline = this.bellBreak.endsAt + TURN_TIME_MS;
      this.revision++;
      return null;
    }
    // 낼 수 있는 사람이 아마테라스에 걸린 사람뿐이면 게임이 멈추므로 여기서 풀고 차례를 돌려준다.
    if (
      [...this.burning].some((id) => this.canPlay(id)) &&
      !this.players.some(
        (player) => this.canPlay(player.userId) && !this.burning.has(player.userId),
      )
    ) {
      const burned = [...this.burning];
      this.burning.clear();
      this.current = this.nextAfter(burned[0]);
      this.newTurn(now);
      this.revision++;
      return null;
    }
    this.eliminateEmpty(true);
    this.finishIfNeeded(now);
    this.revision++;
    return null;
  }

  depart(userId: number, now: number): GameAction | null {
    if (this.phase !== GameStatus.PLAYING) return null;
    const player = this.players.find((entry) => entry.userId === userId);
    if (!player?.active) return null;
    now = this.time(now);
    this.settleRat(now);
    this.remove(player, true);
    if (this.current === userId) {
      this.current = this.nextAfter(userId);
      this.newTurn(now);
      if (this.skills.selection) this.pausedTurnMs = TURN_TIME_MS;
    }
    this.finishIfNeeded(now);
    this.revision++;
    return { kind: 'departed', userId };
  }

  /** 스킬 선택을 열 차례가 됐다면 열어야 하는 서버 시각(결과 표시가 끝나는 때). 아니면 null */
  get skillPickOpensAt(): number | null {
    return this.skillDue && !this.skills.selection && this.phase === GameStatus.PLAYING
      ? (this.resumeAt ?? this.clock)
      : null;
  }
  /** 선택 중이면 마감 시각, 아니면 null */
  get skillPickDeadline(): number | null {
    return this.skills.selection?.deadline ?? null;
  }
  get skillPicking(): boolean {
    return this.skills.selection !== null;
  }

  /**
   * 스킬 선택을 연다. 플레이 중인 사람은 플레이어로, `spectatorIds`(방의 관전자, 방금 탈락한 사람 포함)는 관전자로
   * 후보를 받는다. 열면 카드 내기·종·턴 타이머가 멈춘다. 아직 열 때가 아니면 false.
   */
  openSkillPick(spectatorIds: readonly number[], now: number): boolean {
    if (!this.skillDue || this.phase !== GameStatus.PLAYING || this.skills.selection) return false;
    now = this.time(now);
    if (this.resumeAt !== null && now < this.resumeAt) return false;
    this.skillDue = false;
    const active = this.players.filter((player) => player.active).map((player) => player.userId);
    const participants: SkillParticipant[] = [
      ...active.map((userId) => ({ userId, role: RoomRole.PLAYER })),
      ...[...new Set(spectatorIds)]
        .filter((userId) => !active.includes(userId))
        .map((userId) => ({ userId, role: RoomRole.SPECTATOR })),
    ];
    if (!this.skills.open(participants, now)) return false;
    this.pausedTurnMs = this.deadline === null ? null : Math.max(0, this.deadline - now);
    this.revision++;
    return true;
  }

  rename(userId: number, nickname: string): boolean {
    const player = this.players.find((entry) => entry.userId === userId);
    if (!player || player.nickname === nickname) return false;
    player.rename(nickname);
    this.revision++;
    return true;
  }

  /** 후보 칸 선택(FUNC-009-03). 늦었거나 이미 골랐으면 조용히 무시하고 false */
  chooseSkill(userId: number, choice: SkillChoice, now: number): boolean {
    const selection = this.skills.selection;
    if (!selection) return false;
    now = this.time(now);
    const had = selection.hasChosen(userId);
    try {
      this.skills.choose(userId, choice, now);
    } catch (error) {
      if (error instanceof SkillRuleError) throw new GameRuleError(error.code);
      throw error;
    }
    if (had || !selection.hasChosen(userId)) return false;
    if (!this.skills.selection) this.resumeAfterSkillPick(now);
    this.revision++;
    return true;
  }

  /** 마감이 지났으면 못 고른 사람을 처리하고 선택을 끝낸 뒤 게임을 다시 진행한다. 끝났으면 true */
  settleSkillPick(now: number): boolean {
    now = this.time(now);
    if (!this.skills.settle(now)) return false;
    this.resumeAfterSkillPick(now);
    this.revision++;
    return true;
  }

  /**
   * 방을 나간 사람을 기록하고(안해로 되살리지 않는다) 그 사람의 스킬을 지워 진행 중인 선택 대상에서 뺀다.
   * 상태가 바뀌었으면 true
   */
  releaseSkills(userId: number, now: number): boolean {
    this.left.add(userId);
    const before = this.skills.selection;
    this.skills.drop(userId);
    if (!before) return false;
    if (!this.skills.selection) this.resumeAfterSkillPick(this.time(now));
    this.revision++;
    return true;
  }

  /**
   * 스킬 사용(FUNC-009-04). 보유 칸 `slot`의 스킬을 쓰고 사라지게 한 뒤 사용 알림 액션을 돌려준다.
   * 스킬 선택 중이면 조용히 무시(null). 쓸 수 없는 스킬·시점·역할은 `SKILL_UNAVAILABLE`,
   * 칸 번호·대상이 잘못되면 `VALIDATION_FAILED`다. 플레이 중인 사람은 플레이어로, 아니면 관전자로 본다.
   */
  useSkill(
    userId: number,
    slot: number,
    targetUserId: number | undefined,
    now: number,
    expectedSkillId?: SkillId,
  ): GameAction | null {
    if (this.phase !== GameStatus.PLAYING) throw new GameRuleError(ErrorCode.GAME_ENDED);
    this.settleReset(this.time(now));
    // 스킬 선택 중이거나 안해 연출 중에는 조용히 무시한다.
    if (this.skills.selection || this.resetAt !== null) return null;
    if (!Number.isInteger(slot) || slot < 0) throw new GameRuleError(ErrorCode.VALIDATION_FAILED);
    const skillId = this.skills.inventory(userId).list()[slot];
    if (!skillId || (expectedSkillId !== undefined && expectedSkillId !== skillId))
      throw new GameRuleError(ErrorCode.SKILL_UNAVAILABLE);
    const skill = skillById(skillId);
    const role = this.activePlayerOrNull(userId) ? RoomRole.PLAYER : RoomRole.SPECTATOR;
    const allowed =
      skill.user === SkillUser.BOTH ||
      skill.user === (role === RoomRole.PLAYER ? SkillUser.PLAYER : SkillUser.SPECTATOR);
    // 아직 구현하지 않은 효과, 사용자 역할이 안 맞는 스킬, 사용 시점이 아닌 스킬은 쓸 수 없다.
    if (!skill.available || !allowed || skill.timing === SkillTiming.AUTOMATIC)
      throw new GameRuleError(ErrorCode.SKILL_UNAVAILABLE);
    const at = this.time(now);
    this.settleRat(at);
    if (skill.target === 'one') {
      if (
        targetUserId === undefined ||
        targetUserId === userId ||
        !this.activePlayerOrNull(targetUserId)
      )
        throw new GameRuleError(ErrorCode.VALIDATION_FAILED);
    } else if (targetUserId !== undefined) throw new GameRuleError(ErrorCode.VALIDATION_FAILED);
    // 효과마다 쓸 수 있는 상태가 아니면(예: 숫자 바꾸기는 테이블에 걸 수 있는 내 카드가 있어야 한다) 거부한다.
    if (!this.effectUsable(skillId, userId, at))
      throw new GameRuleError(ErrorCode.SKILL_UNAVAILABLE);
    // 반사로 보유 칸이 줄어들기 전에 쓴 칸부터 소모해야 칸 번호가 밀리지 않는다.
    this.skills.consume(userId, slot);
    // 무지개 반사: 나를 노린 스킬(손 내려치기 포함)을 자동으로 막고 쓴 사람이 대신 맞는다. 반사는 한 번 쓰면
    // 사라지며, 반사된 것을 맞은 쪽도 무지개가 있으면 다시 반사해 반사가 없을 때까지 주고받는다.
    // 쓴 사람이 플레이어가 아니면(관전자의 침 뱉기) 맞을 수 없으므로 반사하지 않는다.
    // 손 내려치기는 대상을 고르지 않아도 직전 종 판정자가 피해자다.
    const aimed =
      skillId === SkillId.HAND_SMASH
        ? this.smashWindow?.userId
        : skill.target === 'one'
          ? targetUserId
          : undefined;
    let victim = aimed;
    const reflectedBy: number[] = [];
    if (aimed !== undefined && role === RoomRole.PLAYER) {
      let shooter = userId;
      while (victim !== undefined && this.skills.consumeSkill(victim, SkillId.RAINBOW_REFLECT)) {
        reflectedBy.push(victim);
        [victim, shooter] = [shooter, victim];
      }
    }
    const effect = this.applySkill(skillId, userId, at, victim);
    this.revision++;
    return {
      kind: 'skill',
      userId,
      skillId,
      targetUserId: victim ?? null,
      ...effect,
      ...(reflectedBy.length ? { reflectedBy } : {}),
    };
  }

  /** 본인에게만 보내는 스킬 상태: 보유 스킬과(선택 중이면) 후보·내 선택 */
  skillState(userId: number): SkillStateEvent {
    const selection = this.skills.selection;
    const role = selection?.roleOf(userId);
    const outcome = selection?.outcome(userId) ?? null;
    return {
      gameId: this.id,
      slots: this.skills.inventory(userId).list(),
      ...(this.ratResults.has(userId) ? { ratResult: this.ratResults.get(userId) } : {}),
      hackKey: this.hacked.get(userId)?.bellKey ?? null,
      hackPlayKey: this.hacked.get(userId)?.playKey ?? null,
      pick:
        selection && role
          ? {
              role,
              candidates: selection.candidates(userId),
              candidate: outcome?.candidate ?? null,
              slot: outcome?.slot ?? null,
              declined: outcome?.declined ?? false,
            }
          : null,
    };
  }

  connection(userId: number, connected: boolean): GameAction | null {
    const player = this.players.find((entry) => entry.userId === userId);
    if (!player || player.connected === connected || this.phase !== GameStatus.PLAYING) return null;
    player.connection(connected);
    this.revision++;
    return { kind: 'connection', userId, connected };
  }

  settlement(): SettleGameInput {
    if (this.phase !== GameStatus.ENDED || this.endedAt === null)
      throw new GameRuleError(ErrorCode.GAME_NOT_FINISHED);
    const winner = this.players.find((player) => player.active);
    const order = [...(winner ? [winner.userId] : []), ...[...this.out].reverse()];
    return {
      gameId: this.id,
      roomCode: this.roomCode,
      roomName: this.input.roomName,
      startedAt: new Date(this.input.now).toISOString(),
      endedAt: new Date(this.endedAt).toISOString(),
      players: order.map((userId, index) => {
        const player = this.players.find((entry) => entry.userId === userId)!;
        return {
          userId,
          rank: index + 1,
          departed: player.status === GamePlayerStatus.DEPARTED,
          ...player.statistics(),
        };
      }),
    };
  }

  confirmSettlement(): void {
    if (this.phase !== GameStatus.ENDED) throw new GameRuleError(ErrorCode.GAME_NOT_FINISHED);
    if (!this.settlementConfirmed) {
      this.settlementConfirmed = true;
      this.revision++;
    }
  }

  snapshot(): GameSnapshot {
    const results =
      this.phase === GameStatus.ENDED
        ? new GameSettlement(this.settlement()).snapshot().players.map((entry) => ({
            ...entry,
            nickname: this.players.find((player) => player.userId === entry.userId)!.nickname,
          }))
        : [];
    return {
      gameId: this.id,
      roomCode: this.roomCode,
      roomName: this.input.roomName,
      status: this.phase,
      revision: this.revision,
      round: this.roundNumber,
      turnId: this.turnToken,
      turnSeq: this.sequence,
      turnUserId: this.current,
      turnDeadline: this.turnDeadline,
      roundResumeAt: this.resumeAt,
      bellHands: this.bellHands?.snapshot() ?? null,
      lastPlayAt: this.playedAt,
      startedAt: this.input.now,
      endedAt: this.endedAt,
      players: this.players.map((player) => ({
        userId: player.userId,
        nickname: player.nickname,
        cosmetics: player.cosmetics,
        status: player.status,
        connected: player.connected,
        handCount: player.handCount,
        tableCount: this.table.cards(player.userId).length,
        topCard: this.table.cards(player.userId)[0]?.face() ?? null,
        automaticTurns: player.automaticTurns,
      })),
      pileCount: this.pile.length,
      fruitTotals: this.table.totals(),
      results,
      settled: this.settlementConfirmed,
      skillSuccesses: this.skills.successCount,
      bellMove: this.bellMove,
      timeStop: this.timeStop,
      bellBreak: this.bellBreak,
      ...(this.bellGlintAt !== undefined && this.clock - this.bellGlintAt < BELL_GLINT_VISIBLE_MS
        ? { bellGlintAt: this.bellGlintAt }
        : {}),
      ...(this.ratImpact && this.clock - this.ratImpact.at < RAT_IMPACT_VISIBLE_MS
        ? { ratImpact: this.ratImpact }
        : {}),
      rat: this.rat ? { endsAt: this.rat.endsAt, cardCount: this.rat.cardCount } : null,
      shell: this.shellAt(this.clock)
        ? { endsAt: this.shell!.endsAt, keys: this.shell!.keys }
        : null,
      rewindUntil: this.canRewind(this.clock) ? this.resumeAt : null,
      smashWindow: this.smashWindow,
      smashed: [...this.smashed].map(([userId, left]) => ({
        userId,
        stage: Math.min(
          HAND_SMASH_STAGES,
          Math.max(1, Math.ceil(left / HAND_SMASH_CARDS_PER_STAGE)),
        ) as 1 | 2 | 3,
      })),
      revolver: this.revolver ? this.revolverPublic(this.revolver) : null,
      ...(this.resetAt !== null ? { resetAt: this.resetAt } : {}),
      burning: [...this.burning],
      skillPick: this.skills.selection
        ? {
            deadline: this.skills.selection.deadline,
            successCount: this.skills.successCount,
            pickNo: this.skills.pickNo,
            total: this.skills.selection.userIds.length,
            done: this.skills.selection.userIds.length - this.skills.selection.pending().length,
          }
        : null,
    };
  }

  /** 내부 Redis 미러용. 클라이언트에는 절대 보내지 않는다. */
  checkpoint(): GameCheckpoint {
    return {
      gameId: this.id,
      roomCode: this.roomCode,
      status: this.phase,
      round: this.roundNumber,
      turnUserId: this.current,
      turnSeq: this.sequence,
      turnId: this.turnToken,
      lastPlayAt: this.playedAt,
      roundResumeAt: this.resumeAt,
      startedAt: this.input.now,
      order: this.players.filter((player) => player.active).map((player) => player.userId),
      out: [...this.out],
      emptied: [...this.emptied],
      players: this.players.map((player) => ({
        userId: player.userId,
        hand: player.handCodes(),
        table: this.table.cards(player.userId).map((card) => card.code()),
        ...player.statistics(),
      })),
      pile: this.pile.map((card) => card.code()),
    };
  }

  private revolverPublic(revolver: { blanks: number }): RevolverPublic {
    return { blanks: revolver.blanks, live: ROULETTE_LIVE };
  }
  private activePlayerOrNull(userId: number): GamePlayer | null {
    const player = this.players.find((entry) => entry.userId === userId);
    return player?.active ? player : null;
  }
  /** 스킬 효과. `available`이 true인 스킬만 여기까지 온다 */
  private applySkill(
    skillId: SkillId,
    userId: number,
    now: number,
    targetUserId?: number,
  ): { ratCrushed?: true; ratMined?: true; shellBroken?: true; revolverBroken?: true } | void {
    switch (skillId) {
      case SkillId.SPARKLE_CARD:
        // 카드를 내기 전에 다시 쓰면 단계가 올라간다.
        this.sparkle.set(userId, Math.min(SPARKLE_MAX_STACK, (this.sparkle.get(userId) ?? 0) + 1));
        break;
      case SkillId.SIX_FRUIT_CARD:
        this.sixCard.add(userId);
        break;
      case SkillId.TIME_STOP: {
        // 시작 연출(INTRO)이 끝난 뒤부터 5초를 센다. 연출 중에도 시간은 멈춰 있고 쓴 사람은 카드를 낼 수 있다.
        // 멈춘 시간만큼 턴 타이머를 뒤로 민다(시간이 흐르지 않는다). 이미 멈춰 있었다면 더해지는 만큼만 민다.
        const previousEnd =
          this.timeStop && this.timeStop.endsAt > now ? this.timeStop.endsAt : now;
        const startsAt = now + TIME_STOP_INTRO_MS;
        const endsAt = startsAt + TIME_STOP_MS;
        if (this.deadline !== null) this.deadline += Math.max(0, endsAt - previousEnd);
        this.timeStop = { userId, startsAt, endsAt };
        break;
      }
      case SkillId.NUMBER_SHIFT:
        // 내 테이블 맨 위 카드의 과일 개수를 1 늘린다(모두에게 보인다). 카드가 테이블을 떠나면 원래대로 돌아온다.
        this.table.cards(userId)[0].boost();
        // 바뀐 과일 수를 본 모든 플레이어가 같은 새 테이블에 종을 칠 수 있다.
        this.sequence++;
        this.playedAt = now;
        break;
      case SkillId.BELL_BREAK: {
        // 종 위의 리볼버는 실탄 여부와 상관없이 함께 부서진다.
        const effect: { revolverBroken?: true; shellBroken?: true } = {};
        if (this.revolver) {
          this.revolver = null;
          effect.revolverBroken = true;
        }
        // 종 야바위 중이면 가짜 종만 부서져 사라지고 진짜 종은 정상으로 남는다(야바위는 끝, 종은 못 치는 시간이 없다).
        if (this.shellAt(now)) {
          this.shell = null;
          return { ...effect, shellBroken: true };
        }
        // 5~15초(1초 단위) 동안 아무도 종을 칠 수 없다. 이미 부서져 있으면 더 늦게 끝나는 쪽을 따른다.
        const endsAt = now + this.randomDuration(BELL_BREAK_MIN_MS, BELL_BREAK_MAX_MS);
        const current = this.bellBrokenAt(now) ? this.bellBreak : null;
        if (!current || current.endsAt < endsAt) this.bellBreak = { endsAt };
        if (this.rat) {
          this.finishRat('crushed', now);
          return { ...effect, ratCrushed: true };
        }
        return effect.revolverBroken ? effect : undefined;
      }
      case SkillId.HACK: {
        // 같은 라운드에 같은 대상에게 쌓인다: 1번 종 키, 2번부터 카드 내기 키도, 3번에 보유 스킬 다시 뽑기(한 번).
        // 4번째부터는 두 키만 다시 섞인다. 라운드가 끝나면 모두 풀린다.
        const stack = (this.hacked.get(targetUserId!)?.stack ?? 0) + 1;
        const bellKey = BELL_MOVE_KEYS[pickIndex(this.random, BELL_MOVE_KEYS.length)];
        const rest = BELL_MOVE_KEYS.filter((key) => key !== bellKey);
        const playKey =
          stack >= HACK_PLAY_KEY_STACK ? rest[pickIndex(this.random, rest.length)] : null;
        this.hacked.set(targetUserId!, { stack, bellKey, playKey });
        if (stack === HACK_REROLL_STACK) this.skills.reroll(targetUserId!);
        break;
      }
      case SkillId.RAT:
        this.ratImpact = undefined;
        // 지뢰가 깔려 있으면 쥐가 밟아 죽고 지뢰도 사라진다.
        if (this.mineBy !== null) {
          const ownMine = this.mineBy === userId;
          this.mineBy = null;
          this.ratImpact = { at: now, outcome: 'mined', cardCount: this.pile.length };
          this.ratResults.set(userId, {
            ...this.ratImpact,
            ...(ownMine ? { ownMine: true as const } : {}),
          });
          return { ratMined: true };
        }
        this.rat = { userId, endsAt: now + RAT_ESCAPE_MS, cardCount: this.pile.length };
        this.ratResults.delete(userId);
        break;
      case SkillId.RUSSIAN_ROULETTE:
        // 종 위에 리볼버를 올려 둔다. 이미 있으면 공포탄 5발·실탄 1발로 다시 채운다.
        this.revolver = { blanks: ROULETTE_BLANKS };
        break;
      case SkillId.MINE:
        this.bellGlintAt = now;
        // 쥐가 종 밑에 있는 동안 지뢰를 깔면 쥐가 지뢰에 죽고 지뢰도 사라진다.
        if (this.rat) {
          this.finishRat('mined', now, this.rat.userId === userId);
          return { ratMined: true };
        }
        this.mineBy = userId;
        break;
      case SkillId.BELL_SHELL_GAME: {
        const keys = [...BELL_SHELL_KEYS];
        this.shell = {
          endsAt: now + BELL_SHELL_MS,
          keys,
          real: pickIndex(this.random, keys.length),
        };
        break;
      }
      case SkillId.DORMAMMU:
        this.rewindRound(now);
        break;
      case SkillId.RESET:
        // 화면이 날아가는 연출이 끝난 뒤(`settleReset`) 처음부터 다시 시작한다. 그때까지 입력이 막히고 턴 타이머는 미룬다.
        this.resetAt = now + RESET_FLING_MS;
        this.deadline = this.resetAt + TURN_TIME_MS;
        break;
      case SkillId.HAND_SMASH:
        // 가장 최근에 종 판정을 낸 사람의 손이 부서진다(창이 닫히면 쓸 수 없으므로 반드시 있다).
        // 라운드가 끝나면 풀리고, 그전에도 자기 카드를 3장 낼 때마다 한 단계씩 회복한다. 이미 부서져 있으면 다시 9장부터다.
        this.smashed.set(targetUserId!, HAND_SMASH_STAGES * HAND_SMASH_CARDS_PER_STAGE);
        this.smashWindow = null;
        break;
      case SkillId.SPIT:
        // 대상 화면에만 보이는 연출이라 서버가 바꾸는 상태가 없다(사용 알림만 간다).
        break;
      case SkillId.AMATERASU:
        this.burning.add(targetUserId!);
        // 대상의 차례였다면 건너뛴다.
        if (this.current === targetUserId) {
          this.current = this.nextAfter(targetUserId!);
          this.newTurn(now);
        }
        break;
      case SkillId.BELL_MOVE: {
        // 종이 옮겨져 있는 동안 쓴 횟수를 쌓는다. 옮기기가 끝난 뒤에 쓰면 1부터 다시 센다.
        const moving = this.bellMove !== null && now < this.bellMove.endsAt;
        this.bellMoveStack = moving ? this.bellMoveStack + 1 : 1;
        if (this.bellMoveStack >= BELL_FLING_STACK) {
          // 연타: 종이 화면 밖으로 날아가 3~5초(1초 단위) 동안 안 보이고 아무도 칠 수 없다(옮기기 효과는 끝난다).
          this.bellMove = null;
          this.bellMoveStack = 0;
          const endsAt = now + this.randomDuration(BELL_FLING_MIN_MS, BELL_FLING_MAX_MS);
          const current = this.bellBrokenAt(now) ? this.bellBreak : null;
          if (!current || current.endsAt < endsAt) this.bellBreak = { endsAt, flung: true };
          break;
        }
        // 모두 같은 자리·같은 키. 다시 쓰면 새로 정해 시간을 다시 센다.
        this.bellMove = {
          position: pickIndex(this.random, BELL_MOVE_POSITIONS),
          key: BELL_MOVE_KEYS[pickIndex(this.random, BELL_MOVE_KEYS.length)],
          endsAt: now + BELL_MOVE_MS,
        };
        break;
      }
      default:
        throw new Error(`Skill effect not implemented: ${skillId}`);
    }
  }
  private activePlayer(userId: number): GamePlayer {
    const player = this.players.find((entry) => entry.userId === userId);
    if (!player?.active) throw new GameRuleError(ErrorCode.SPECTATOR_FORBIDDEN);
    return player;
  }
  private remove(player: GamePlayer, departed: boolean, advanceRound = true): void {
    this.pile.push(...player.eliminate(departed), ...this.table.remove(player.userId));
    // 나가는 사람 몫의 원래 카드는 돌려받을 수 없으므로 보관 스택으로 간다.
    this.returnOriginals();
    if (this.rat?.userId === player.userId) this.finishRat('missed', this.clock);
    this.out.push(player.userId);
    this.skills.clear(player.userId);
    this.sparkle.delete(player.userId);
    this.sixCard.delete(player.userId);
    this.emptied = this.emptied.filter((id) => id !== player.userId);
    this.burning.delete(player.userId);
    this.smashed.delete(player.userId);
    this.hacked.delete(player.userId);
    if (this.timeStop?.userId === player.userId) this.timeStop = null;
    if (advanceRound) {
      this.advanceRound();
      this.burning.clear();
      this.smashed.clear();
      this.hacked.clear();
      this.mineBy = null;
    }
  }
  private advanceRound(): void {
    if (this.roundNumber % SKILL_PICK_EVERY === 0) this.skillDue = true;
    this.roundNumber++;
  }
  /**
   * 테이블을 떠난 과일 6개 카드가 대신했던 원래 카드를 낸 사람의 덱 맨 아래로 돌려준다.
   * 이미 탈락·이탈한 사람이면 보관 스택으로 간다.
   */
  private returnOriginals(): void {
    for (const { userId, card } of this.table.drainReturned()) {
      const owner = this.activePlayerOrNull(userId);
      if (!owner) {
        this.pile.push(card);
        continue;
      }
      owner.take([card]);
      // 마지막 카드로 낸 특수 카드였다면 덱이 다시 생겼으므로 덱이 떨어진 사람 목록에서 뺀다.
      this.emptied = this.emptied.filter((id) => id !== userId);
    }
  }
  private markEmptied(userId: number): void {
    this.emptied = [...this.emptied.filter((id) => id !== userId), userId];
  }
  /** 차례에서 카드를 낼 수 있는 사람: 게임 중이고 덱이 남은 플레이어 */
  private canPlay(userId: number): boolean {
    const player = this.players.find((entry) => entry.userId === userId);
    return !!player?.active && player.handCount > 0;
  }
  /**
   * 종 판정이 끝났거나 아무도 종을 치지 않았다. 덱이 0장인 플레이어를 덱이 떨어진 순서대로 탈락시킨다.
   * 모두 0장이면 마지막으로 카드를 낸 사람(emptied의 끝)은 남겨 1등이 되게 한다.
   */
  private eliminateEmpty(exhausted = false): void {
    const empty = this.players.filter((player) => player.active && player.handCount === 0);
    if (!empty.length) return;
    const holders = this.players.filter((player) => player.active && player.handCount > 0);
    const survivor = holders.length
      ? null
      : (this.emptied.filter((id) => empty.some((player) => player.userId === id)).at(-1) ?? null);
    const ordered = [...empty].sort(
      (a, b) => this.emptied.indexOf(a.userId) - this.emptied.indexOf(b.userId),
    );
    for (const player of ordered) if (player.userId !== survivor) this.remove(player, false, false);
    if (exhausted) this.current = null;
  }
  private effectUsable(skillId: SkillId, userId: number, now: number): boolean {
    // 손 개 쌔게 내려치기는 종 판정이 난 지 2초 안에, 판정을 낸 사람이 아닌 플레이어만 쓴다.
    if (skillId === SkillId.DORMAMMU) return this.canRewind(now);
    if (skillId === SkillId.HAND_SMASH) {
      const window = this.smashWindow;
      return (
        !!window &&
        now <= window.endsAt &&
        window.userId !== userId &&
        this.activePlayerOrNull(window.userId) !== null
      );
    }
    if (skillId === SkillId.NUMBER_SHIFT) return this.table.cards(userId)[0]?.canBoost ?? false;
    // 쥐새끼는 종 밑 보관 스택에 카드가 있어야 쓴다.
    if (skillId === SkillId.RAT) return this.pile.length > 0 && !this.rat;
    return true;
  }
  get ratDeadline(): number | null {
    return this.rat?.endsAt ?? null;
  }
  /** 안해 연출이 끝나 게임을 다시 시작해야 하는 서버 시각. 없으면 null */
  get resetDeadline(): number | null {
    return this.phase === GameStatus.PLAYING ? this.resetAt : null;
  }
  /** 방 타이머 또는 마감 뒤 첫 명령이 처음부터 다시 시작한다. 시작했으면 true */
  settleReset(now: number): boolean {
    if (this.phase !== GameStatus.PLAYING || this.resetAt === null || now < this.resetAt)
      return false;
    this.resetAt = null;
    this.restart(now);
    this.revision++;
    return true;
  }
  /** 방 타이머 또는 마감 뒤 첫 명령이 카드를 한 번만 넘긴다. */
  settleRat(now: number): boolean {
    const rat = this.rat;
    if (!rat || now < rat.endsAt) return false;
    this.finishRat('stolen', rat.endsAt);
    this.revision++;
    return true;
  }
  private finishRat(outcome: RatResult['outcome'], now: number, ownMine = false): void {
    const rat = this.rat;
    if (!rat) return;
    this.rat = null;
    if (outcome === 'stolen') {
      const player = this.activePlayer(rat.userId);
      player.take(this.pile.splice(0, rat.cardCount));
      this.emptied = this.emptied.filter((id) => id !== rat.userId);
      if (this.current === null && !this.burning.has(player.userId)) {
        this.current = player.userId;
        this.newTurn(now);
      }
    }
    if (outcome === 'mined' || outcome === 'crushed')
      this.ratImpact = { at: now, outcome, cardCount: rat.cardCount };
    this.ratResults.set(rat.userId, {
      at: now,
      outcome,
      cardCount: rat.cardCount,
      ...(ownMine ? { ownMine: true as const } : {}),
    });
  }
  /** 종이 부서져 있나 */
  private bellBrokenAt(now: number): boolean {
    return this.bellBreak !== null && now < this.bellBreak.endsAt;
  }
  /** 지금 시간 정지를 쓴 사람. 정지 중이 아니면 null */
  private stopperAt(now: number): number | null {
    return this.timeStop && now < this.timeStop.endsAt ? this.timeStop.userId : null;
  }
  /** 시간 정지 중이라 이 사람은 움직일 수 없나(쓴 사람은 움직일 수 있다) */
  private frozenFor(userId: number, now: number): boolean {
    const stopper = this.stopperAt(now);
    return stopper !== null && stopper !== userId;
  }
  private nextAfter(userId: number): number | null {
    const index = this.players.findIndex((player) => player.userId === userId);
    for (let step = 1; step <= this.players.length; step++) {
      const player = this.players[(index + step) % this.players.length];
      if (player.active && player.handCount > 0 && !this.burning.has(player.userId))
        return player.userId;
    }
    return null;
  }
  private newTurn(now: number): void {
    this.turnToken++;
    // 시간 정지 중에 새 차례가 되면(쓴 사람이 카드를 냄) 정지가 끝난 뒤부터 턴 시간을 센다.
    const stopEnds = this.timeStop && this.timeStop.endsAt > now ? this.timeStop.endsAt : now;
    this.deadline = Math.max(now, this.resumeAt ?? now, stopEnds) + TURN_TIME_MS;
  }
  private finishIfNeeded(now: number): void {
    if (this.players.filter((player) => player.active).length > 1) return;
    this.phase = GameStatus.ENDED;
    this.skills.cancelSelection();
    this.bellMove = null;
    this.resetAt = null;
    this.timeStop = null;
    this.bellBreak = null;
    this.rat = null;
    this.burning.clear();
    this.smashed.clear();
    this.smashWindow = null;
    this.hacked.clear();
    this.mineBy = null;
    this.revolver = null;
    this.shell = null;
    this.rewind = null;
    this.roundStart = null;
    this.skillDue = false;
    this.pausedTurnMs = null;
    this.endedAt = now;
    this.current = null;
    this.deadline = null;
    this.resumeAt = null;
  }
  private resumeAfterSkillPick(now: number): void {
    if (this.pausedTurnMs === null) return;
    this.deadline = now + this.pausedTurnMs;
    this.pausedTurnMs = null;
  }
  private time(now: number): number {
    if (!Number.isSafeInteger(now) || now < 0) throw new Error('Invalid server time');
    this.clock = Math.max(now, this.clock);
    return this.clock;
  }
}
