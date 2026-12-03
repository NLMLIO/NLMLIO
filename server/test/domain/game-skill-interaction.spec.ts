import {
  BELL_FLING_MAX_MS,
  BELL_FLING_MIN_MS,
  BELL_MOVE_KEYS,
  BELL_MOVE_MS,
  Fruit,
  SkillId,
  skillById,
} from '@nlmlio/shared';
import { Card, Deck } from '../../src/domain/card/deck';
import { Game } from '../../src/domain/game/game';

/**
 * 스킬끼리의 상호작용(FUNC-009-05, 2026-12-02): 종 야바위×종 부수기, 러시안 룰렛×종 부수기·지뢰·무지개 반사,
 * 해킹 중첩, 종 옮기기 연타.
 */

const card = (fruit: Fruit, count: 1 | 2 | 3 | 4 | 5) => new Card(fruit, count);
/** 1번 딸기 2, 2번 딸기 3, 나머지 바나나 1: 1·2번이 한 장씩 내면 정확히 5개다 */
const alternating = (players: number, rounds = 12) =>
  new Deck(
    Array.from({ length: rounds * players }, (_, index) => {
      const seat = index % players;
      return seat === 0
        ? card(Fruit.STRAWBERRY, 2)
        : seat === 1
          ? card(Fruit.STRAWBERRY, 3)
          : card(Fruit.BANANA, 1);
    }),
  );
const start = (players: number, random: () => number) =>
  Game.create(
    {
      gameId: 'interaction-game',
      roomCode: '123456',
      roomName: '상호작용',
      players: Array.from({ length: players }, (_, index) => ({
        userId: index + 1,
        nickname: `회원${index + 1}`,
      })),
      now: 0,
    },
    alternating(players),
    random,
  );

/** 지정한 값을 차례로 돌려주고 끝나면 마지막 값을 반복하는 난수(사람마다 후보를 다르게 줄 때 쓴다) */
const sequenceRandom = (...values: number[]) => {
  let index = 0;
  return () => values[Math.min(index++, values.length - 1)];
};
/** 후보 3칸이 모두 같은 스킬이 되는 난수 6개(등급, 그 등급 안의 순번) */
const asShell = [0.6, 0.55, 0.6, 0.55, 0.6, 0.55];
const asBreak = [0.6, 0.4, 0.6, 0.4, 0.6, 0.4];
const asMine = [0.6, 0.9, 0.6, 0.9, 0.6, 0.9];
const asReflect = [0.9, 0.6, 0.9, 0.6, 0.9, 0.6];
const asHack = [0.6, 0.7, 0.6, 0.7, 0.6, 0.7];
const asRoulette = [0.9, 0, 0.9, 0, 0.9, 0];

/** 플레이어와 관전자가 모두 첫 칸을 고르게 하고 끝난 시각을 돌려준다 */
const hold = (game: Game, spectators: number[] = []): number => {
  game.openSkillPick(spectators, 0);
  for (const id of [...game.userIds, ...spectators]) game.chooseSkill(id, { slot: 0 }, 10);
  return 10;
};
const ringAfterTwoCards = (game: Game, from: number) => {
  game.play(1, game.turnId, from);
  game.play(2, game.turnId, from + 1);
  return game.ring(1, game.turnSeq, from + 2);
};

describe('종 야바위 × 종 부수기', () => {
  const setup = () => {
    const game = start(2, sequenceRandom(...asShell, ...asBreak));
    const at = hold(game);
    expect(game.skillState(1).slots).toEqual([SkillId.BELL_SHELL_GAME]);
    expect(game.skillState(2).slots).toEqual([SkillId.BELL_BREAK]);
    game.useSkill(1, 0, undefined, at + 1);
    return { game, at };
  };

  it('가짜 종만 부서지고 진짜 종은 정상으로 남는다(야바위는 끝나고 종을 못 치는 시간도 없다)', () => {
    const { game, at } = setup();
    expect(game.snapshot().shell).not.toBeNull();
    expect(game.useSkill(2, 0, undefined, at + 2)).toMatchObject({
      skillId: SkillId.BELL_BREAK,
      shellBroken: true,
    });
    expect(game.snapshot().shell).toBeNull();
    expect(game.snapshot().bellBreak).toBeNull();
    // 종 번호 없이 평소처럼 치면 성공이다
    game.play(1, game.turnId, at + 3);
    game.play(2, game.turnId, at + 4);
    expect(game.ring(1, game.turnSeq, at + 5)).toMatchObject({ kind: 'bell', success: true });
  });
});

describe('러시안 룰렛 × 종 부수기·지뢰·무지개 반사', () => {
  /** 1·2번은 `asPlayers`를, 관전자 9번은 러시안 룰렛을 든다. 마지막 난수(0)가 리볼버에서 실탄을 고른다 */
  const setup = (asPlayers: number[]) => {
    const game = start(2, sequenceRandom(...asPlayers, ...asPlayers, ...asRoulette));
    const at = hold(game, [9]);
    expect(game.skillState(9).slots).toEqual([SkillId.RUSSIAN_ROULETTE]);
    game.useSkill(9, 0, undefined, at + 1);
    expect(game.snapshot().revolver).toEqual({ blanks: 5, live: 1 });
    return { game, at };
  };

  it('종 부수기를 쓰면 리볼버도 실탄 여부와 상관없이 부서진다', () => {
    const { game, at } = setup(asBreak);
    expect(game.useSkill(1, 0, undefined, at + 2)).toMatchObject({
      skillId: SkillId.BELL_BREAK,
      revolverBroken: true,
    });
    expect(game.snapshot().revolver).toBeNull();
    expect(game.snapshot().bellBreak).not.toBeNull();
  });

  it('지뢰가 터지면 리볼버도 함께 부서지고 발사하지 않는다', () => {
    const { game, at } = setup(asMine);
    game.useSkill(1, 0, undefined, at + 2);
    const action = ringAfterTwoCards(game, at + 3);
    expect(action).toMatchObject({ kind: 'bell', mined: true, revolverBroken: true });
    expect(action).not.toHaveProperty('revolver');
    expect(game.snapshot().revolver).toBeNull();
  });

  it('지뢰가 터지지 않는 오발이면 리볼버는 평소대로 발사된다', () => {
    const { game, at } = setup(asMine);
    game.useSkill(1, 0, undefined, at + 2);
    game.play(1, game.turnId, at + 3);
    const action = game.ring(2, game.turnSeq, at + 4);
    expect(action).toMatchObject({ success: false, revolver: { fired: 'live' } });
    expect(action).not.toHaveProperty('revolverBroken');
  });

  it('실탄을 맞은 사람이 무지개 반사를 가지면 반사해서 총이 부서지고, 종 판정은 평소대로 성공한다', () => {
    const { game, at } = setup(asReflect);
    expect(game.skillState(1).slots).toEqual([SkillId.RAINBOW_REFLECT]);
    const action = ringAfterTwoCards(game, at + 2);
    expect(action).toMatchObject({
      kind: 'bell',
      success: true,
      movedCards: 2,
      revolver: { fired: 'reflected', blanks: 5 },
    });
    // 평소 성공처럼 카드를 가져가고 성공 횟수에 들어가며, 반사는 소모되고 총은 사라진다
    expect(game.snapshot().skillSuccesses).toBe(1);
    expect(game.skillState(1).slots).toEqual([]);
    expect(game.skillState(2).slots).toEqual([SkillId.RAINBOW_REFLECT]);
    expect(game.snapshot().revolver).toBeNull();
  });

  it('반사가 없으면 실탄은 반사되지 않고 평소대로 카드가 종 밑으로 간다', () => {
    const { game, at } = setup(asMine);
    // 지뢰를 쓰지 않고 곧바로 친다: 지뢰도 반사도 없다
    expect(ringAfterTwoCards(game, at + 2)).toMatchObject({
      success: false,
      movedCards: 2,
      revolver: { fired: 'live' },
    });
  });
});

describe('해킹 중첩', () => {
  /** 4명이 해킹을 든다. 1·2·3번이 4번을 해킹한다. 난수는 `roll`이 있으면 그 값으로 고정한다 */
  const setup = () => {
    const roll: { value: number | null } = { value: null };
    const base = sequenceRandom(...asHack);
    const game = start(4, () => roll.value ?? base());
    const at = hold(game);
    expect(game.skillState(4).slots).toEqual([SkillId.HACK]);
    return { game, at, roll };
  };

  it('1번은 종 키, 2번부터는 카드 내기 키도(종 키와 다르게), 3번은 보유 스킬을 다시 뽑는다', () => {
    const { game, at, roll } = setup();
    game.useSkill(1, 0, 4, at + 1);
    expect(BELL_MOVE_KEYS as readonly (string | null)[]).toContain(game.skillState(4).hackKey);
    expect(game.skillState(4).hackPlayKey).toBeNull();
    expect(game.skillState(4).slots).toEqual([SkillId.HACK]);

    game.useSkill(2, 0, 4, at + 2);
    const second = game.skillState(4);
    expect(BELL_MOVE_KEYS as readonly (string | null)[]).toContain(second.hackPlayKey);
    expect(second.hackPlayKey).not.toBe(second.hackKey);
    expect(second.slots).toEqual([SkillId.HACK]);

    // 3번째: 가진 스킬이 같은 칸에서 같은 등급의 다른 스킬로 바뀐다(난수는 첫 번째 후보로 고정)
    roll.value = 0;
    game.useSkill(3, 0, 4, at + 3);
    const rerolled = game.skillState(4).slots;
    expect(rerolled).toHaveLength(1);
    expect(rerolled).not.toEqual([SkillId.HACK]);
    expect(skillById(rerolled[0]!).grade).toBe(skillById(SkillId.HACK).grade);
    // 대상 말고는 아무도 영향이 없다
    expect(game.skillState(1).hackKey).toBeNull();
  });

  it('다음 종 판정이 나면 종 키·카드 내기 키 해킹이 모두 풀린다', () => {
    const { game, at } = setup();
    game.useSkill(1, 0, 4, at + 1);
    game.useSkill(2, 0, 4, at + 2);
    expect(game.skillState(4).hackPlayKey).not.toBeNull();
    expect(ringAfterTwoCards(game, at + 3)).toMatchObject({ success: true });
    expect(game.skillState(4).hackKey).toBeNull();
    expect(game.skillState(4).hackPlayKey).toBeNull();
  });
});

describe('종 옮기기 연타', () => {
  /** 세 명이 종 옮기기(⭐ 첫째)를 든다 */
  const setup = () => {
    const game = start(3, () => 0);
    const at = hold(game);
    expect(game.userIds.map((id) => game.skillState(id).slots)).toEqual([
      [SkillId.BELL_MOVE],
      [SkillId.BELL_MOVE],
      [SkillId.BELL_MOVE],
    ]);
    return { game, at };
  };

  it('종이 옮겨져 있는 동안 3번 쓰면 종이 날아가 3~5초 동안 아무도 칠 수 없다', () => {
    const { game, at } = setup();
    game.useSkill(1, 0, undefined, at + 1);
    game.useSkill(2, 0, undefined, at + 500);
    expect(game.snapshot().bellBreak).toBeNull();
    expect(game.snapshot().bellMove).not.toBeNull();
    game.useSkill(3, 0, undefined, at + 900);
    const snapshot = game.snapshot();
    // 옮기기 효과는 끝나고, 종은 날아가 안 보인다
    expect(snapshot.bellMove).toBeNull();
    expect(snapshot.bellBreak).toMatchObject({ flung: true });
    const duration = snapshot.bellBreak!.endsAt - (at + 900);
    expect(duration).toBeGreaterThanOrEqual(BELL_FLING_MIN_MS);
    expect(duration).toBeLessThanOrEqual(BELL_FLING_MAX_MS);
    expect(duration % 1000).toBe(0);
    game.play(1, game.turnId, at + 1000);
    game.play(2, game.turnId, at + 1001);
    for (const id of [1, 2, 3]) expect(game.ring(id, game.turnSeq, at + 1002)).toBeNull();
    // 돌아오면 평소와 같다
    expect(game.ring(1, game.turnSeq, snapshot.bellBreak!.endsAt)).toMatchObject({
      kind: 'bell',
      success: true,
    });
  });

  it('옮기기가 끝나 종이 원래대로 돌아온 뒤 쓰면 횟수를 처음부터 다시 센다', () => {
    const { game, at } = setup();
    game.useSkill(1, 0, undefined, at + 1);
    game.useSkill(2, 0, undefined, at + 1 + BELL_MOVE_MS + 1);
    game.useSkill(3, 0, undefined, at + 1 + BELL_MOVE_MS + 100);
    // 두 번째가 1번째로 다시 센 것이므로 세 번째는 2번째일 뿐이다
    expect(game.snapshot().bellBreak).toBeNull();
    expect(game.snapshot().bellMove).not.toBeNull();
  });
});
