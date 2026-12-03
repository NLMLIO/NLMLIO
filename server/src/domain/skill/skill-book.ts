import {
  ErrorCode,
  RoomRole,
  SKILL_CANDIDATE_COUNT,
  SKILL_PICK_TIME_MS,
  SKILL_SLOT_COUNT,
} from '@nlmlio/shared';
import type { SkillChoice } from '@nlmlio/shared';
import { SkillInventory } from './skill-inventory';
import type { SkillHolding } from './skill-inventory';
import { SkillSelection } from './skill-selection';
import type { SkillOutcome, SkillParticipant } from './skill-selection';
import type { SkillId } from '@nlmlio/shared';
import { pickIndex, rerollSameGrade, rollCandidates } from './skill-roll';
import type { Random } from './skill-roll';

export class SkillRuleError extends Error {
  constructor(readonly code: ErrorCode) {
    super(code);
  }
}

const invalid = (): SkillRuleError => new SkillRuleError(ErrorCode.VALIDATION_FAILED);
const validSlot = (value: unknown): value is number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= 0 &&
  value < SKILL_CANDIDATE_COUNT;

/**
 * 게임 한 판의 스킬 상태(FUNC-009): 종 성공 횟수, 사람별 보유 칸, 진행 중인 선택.
 * 시간은 서버가 넘겨준다. 모든 변경은 동기 메서드라 방 큐 안에서 한 번에 하나씩 일어난다.
 */
export class SkillBook {
  private readonly inventories = new Map<number, SkillInventory>();
  private current: SkillSelection | null = null;
  private successes = 0;
  private selectionsOpened = 0;

  constructor(private readonly random: Random) {}

  get successCount(): number {
    return this.successes;
  }
  /** 선택 중이면 그 선택, 아니면 null. 게임은 선택 중에 일시정지한다. */
  get selection(): SkillSelection | null {
    return this.current;
  }
  inventory(userId: number): SkillHolding {
    return this.holding(userId);
  }

  get pickNo(): number {
    return this.selectionsOpened;
  }

  countSuccess(): void {
    this.successes++;
  }

  /**
   * `participants` 모두에게 후보 3칸을 만들어 선택을 연다. 대상이 없으면 열지 않고 false.
   * 선택 중에 다시 열 수 없다.
   */
  open(participants: SkillParticipant[], now: number): boolean {
    if (this.current) throw new Error('Skill selection is already open');
    const selection = new SkillSelection(
      new Map(
        participants.map(({ userId, role }) => [
          userId,
          { role, candidates: rollCandidates(role, this.random) },
        ]),
      ),
      now + SKILL_PICK_TIME_MS,
    );
    if (selection.complete) return false;
    this.current = selection;
    this.selectionsOpened++;
    return true;
  }

  /**
   * 후보 칸 선택. 선택이 없거나 이미 골랐거나 시간이 끝난 뒤의 요청은 조용히 무시한다.
   * 선택 대상이 아니거나 값이 잘못되면 거부한다. 전원이 고르면 선택이 끝난다.
   */
  choose(userId: number, choice: SkillChoice, now: number): void {
    const selection = this.current;
    if (!selection) return;
    if (!selection.has(userId)) throw new SkillRuleError(ErrorCode.NOT_IN_ROOM);
    if (now >= selection.deadline || selection.hasChosen(userId)) return;
    const holding = this.holding(userId);
    let outcome: SkillOutcome;
    if ('decline' in choice) {
      if (choice.decline !== true || !holding.isFull) throw invalid();
      outcome = { candidate: null, slot: null, declined: true };
    } else {
      if (!validSlot(choice.slot)) throw invalid();
      if (holding.isFull) {
        if (!Number.isInteger(choice.replace) || !this.validReplace(choice.replace!))
          throw invalid();
      } else if (choice.replace !== undefined) throw invalid();
      const skillId = selection.candidates(userId)[choice.slot];
      let slot: number;
      if (holding.isFull) {
        slot = choice.replace!;
        holding.replace(slot, skillId);
      } else {
        holding.add(skillId);
        slot = holding.list().length - 1;
      }
      outcome = { candidate: choice.slot, slot, declined: false };
    }
    selection.markChosen(userId, outcome);
    if (selection.complete) this.current = null;
  }

  /**
   * 마감 시각이 지났으면 못 고른 사람을 처리하고 선택을 끝낸다. 끝났으면 true.
   * 빈 칸이 있으면 후보 중 하나를 무작위로 넣고, 가득 찼으면 받지 않은 것으로 본다(009-03).
   */
  settle(now: number): boolean {
    const selection = this.current;
    if (!selection || now < selection.deadline) return false;
    for (const userId of selection.pending()) {
      const holding = this.holding(userId);
      if (holding.isFull) {
        selection.markChosen(userId, { candidate: null, slot: null, declined: true });
        continue;
      }
      const candidates = selection.candidates(userId);
      const candidate = pickIndex(this.random, candidates.length);
      holding.add(candidates[candidate]);
      selection.markChosen(userId, {
        candidate,
        slot: holding.list().length - 1,
        declined: false,
      });
    }
    this.current = null;
    return true;
  }

  /** 탈락해 관전자가 됐다. 스킬만 사라지고 이후 선택에는 관전자로 계속 참여한다. */
  clear(userId: number): void {
    this.inventories.get(userId)?.clear();
  }

  /** 게임을 떠났다(이탈·퇴장). 스킬이 사라지고 진행 중인 선택 대상에서도 빠진다. */
  drop(userId: number): void {
    this.inventories.delete(userId);
    const selection = this.current;
    if (!selection) return;
    selection.remove(userId);
    if (selection.complete) this.current = null;
  }

  /** 보유 칸 `slot`의 스킬을 쓴다(한 번 쓰면 사라진다). 그 칸이 비어 있으면 null */
  consume(userId: number, slot: number): SkillId | null {
    return this.inventories.get(userId)?.useSlot(slot) ?? null;
  }

  /** 이 스킬을 하나 쓴다(무지개 반사처럼 사용자가 고르지 않고 자동으로 나가는 스킬). 없으면 false */
  consumeSkill(userId: number, skillId: SkillId): boolean {
    return this.inventories.get(userId)?.use(skillId) ?? false;
  }

  /**
   * 해킹 3번째: 이 플레이어가 가진 스킬을 같은 등급 안에서 다른 스킬로 무작위로 바꿔 같은 칸에 넣는다.
   * 가진 개수와 칸마다의 등급은 그대로다(없으면 아무 일도 없다).
   */
  reroll(userId: number): void {
    const holding = this.inventories.get(userId);
    if (!holding) return;
    holding
      .list()
      .forEach((skillId, slot) =>
        holding.replace(slot, rerollSameGrade(RoomRole.PLAYER, skillId, this.random)),
      );
  }

  /** 게임이 끝나는 등 선택을 더 이어갈 수 없다. 보유 스킬은 그대로 둔다 */
  cancelSelection(): void {
    this.current = null;
  }

  /** 도르마무: 되돌린 판정이 센 성공 1회를 취소한다 */
  uncountSuccess(): void {
    if (this.successes > 0) this.successes--;
  }

  /** 안해(009-05): 종 성공 횟수와 모든 보유 스킬, 진행 중인 선택을 처음 상태로 돌린다. */
  reset(): void {
    this.inventories.clear();
    this.current = null;
    this.successes = 0;
    this.selectionsOpened = 0;
  }

  private validReplace(slot: number): boolean {
    return slot >= 0 && slot < SKILL_SLOT_COUNT;
  }
  private holding(userId: number): SkillInventory {
    let inventory = this.inventories.get(userId);
    if (!inventory) {
      inventory = new SkillInventory();
      this.inventories.set(userId, inventory);
    }
    return inventory;
  }
}
