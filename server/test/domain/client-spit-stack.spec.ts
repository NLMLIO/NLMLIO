import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import * as shared from '@nlmlio/shared';
import ts from 'typescript';

interface Store {
  useGameStore: {
    getState: () => {
      spitHits: Record<number, { endsAt: number; layer: number; byPlayer: boolean }[]>;
    };
    setState: (partial: object) => void;
  };
  gameEvents?: object;
  [name: string]: unknown;
}

/** 클라이언트 게임 스토어를 그대로 불러온다. 시계는 `clock.now`로 고정한다 */
function loadStore(clock: { now: number }) {
  const exports = {} as Store;
  const script = ts.transpileModule(
    readFileSync(resolve(__dirname, '../../../client/src/stores/game-store.ts'), 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
  ).outputText;
  let state: Record<string, unknown> = {};
  const create = (init: () => Record<string, unknown>) => {
    state = init();
    return {
      getState: () => state,
      setState: (partial: object | ((current: object) => object)) => {
        state = { ...state, ...(typeof partial === 'function' ? partial(state) : partial) };
      },
    };
  };
  const modules: Record<string, unknown> = { zustand: { create }, '@nlmlio/shared': shared };
  runInNewContext(script, {
    exports,
    require: (name: string) => modules[name],
    Date: { now: () => clock.now },
  });
  return exports;
}

describe('침 뱉기를 연속으로 맞은 화면', () => {
  const duration = shared.SPIT_COVER_MS + shared.SPIT_DRIP_MS;
  const setup = () => {
    const clock = { now: 1000 };
    const store = loadStore(clock);
    const events = Object.values(store).find(
      (value): value is { action: (event: object) => boolean } =>
        typeof (value as { action?: unknown })?.action === 'function',
    )!;
    let revision = 1;
    // 1·3번은 플레이 중인 플레이어, 2번이 침을 맞는다. 4번은 탈락했고 9번은 처음부터 관전자(스냅샷에 없음)다.
    const active = (userId: number) => ({ userId, status: 'ACTIVE' });
    store.useGameStore.setState({
      snapshot: {
        gameId: 'g',
        revision,
        players: [active(1), active(2), active(3), { userId: 4, status: 'ELIMINATED' }],
      },
    });
    const spit = (at: number, caster = 1) => {
      clock.now = at;
      events.action({
        gameId: 'g',
        revision: ++revision,
        kind: 'skill',
        userId: caster,
        skillId: 'SPIT',
        targetUserId: 2,
      });
      return store.useGameStore.getState().spitHits[2];
    };
    return { spit };
  };

  describe('플레이어가 뱉은 침', () => {
    it('남은 시간 위에 새 침의 시간을 더해 쌓고, 쌓인 침 전부가 같은 때 끝난다', () => {
      const { spit } = setup();
      spit(1000);
      const hits = spit(2000);
      // 첫 침은 1000+6000에 끝날 예정이었지만, 남은 5000에 새 6000을 더해 모두 13000에 끝난다.
      expect(hits.map((hit) => [hit.endsAt, hit.layer])).toEqual([
        [1000 + duration + duration, 0],
        [1000 + duration + duration, 1],
      ]);
      const third = spit(2500);
      expect(third.map((hit) => hit.layer)).toEqual([0, 1, 2]);
      expect(new Set(third.map((hit) => hit.endsAt))).toEqual(new Set([1000 + 3 * duration]));
    });

    it('다른 플레이어가 뱉어도 같은 대상에게는 함께 쌓인다', () => {
      const { spit } = setup();
      spit(1000, 1);
      const hits = spit(1500, 3);
      expect(hits.map((hit) => hit.endsAt)).toEqual([1000 + 2 * duration, 1000 + 2 * duration]);
    });

    it('모두 끝난 뒤에 맞으면 처음부터 다시 시작한다', () => {
      const { spit } = setup();
      spit(1000);
      spit(4000);
      // 쌓인 끝(1000 + 12000) 전에는 계속 쌓인 채 남아 있다
      expect(spit(1000 + 2 * duration - 1).map((hit) => hit.layer)).toEqual([0, 1, 2]);
      // 모두 끝난 뒤에는 처음 자리부터, 그때부터 6초
      const fresh = spit(100_000);
      expect(fresh.map((hit) => [hit.endsAt, hit.layer])).toEqual([[100_000 + duration, 0]]);
    });
  });

  describe('관전자가 뱉은 침', () => {
    it('쌓지 않고 맞은 때부터 각자 제 시간에 끝난다', () => {
      const { spit } = setup();
      spit(1000, 9);
      const hits = spit(2000, 9);
      expect(hits.map((hit) => [hit.endsAt, hit.layer, hit.byPlayer])).toEqual([
        [1000 + duration, 0, false],
        [2000 + duration, 1, false],
      ]);
    });

    it('탈락해서 지켜보는 사람도 관전자로 본다', () => {
      const { spit } = setup();
      spit(1000, 4);
      expect(spit(2000, 4).map((hit) => hit.endsAt)).toEqual([1000 + duration, 2000 + duration]);
    });

    it('끝난 침은 버리고, 남은 침이 있으면 그 위의 새 자리에 쌓는다', () => {
      const { spit } = setup();
      spit(1000, 9);
      spit(4000, 9);
      // 첫 침만 끝난 뒤
      expect(spit(1000 + duration + 1, 9).map((hit) => hit.layer)).toEqual([1, 2]);
      // 모두 끝난 뒤에는 처음 자리부터
      expect(spit(100_000, 9).map((hit) => hit.layer)).toEqual([0]);
    });
  });

  describe('플레이어와 관전자의 침이 함께 있을 때', () => {
    it('서로의 끝나는 시각을 건드리지 않는다', () => {
      const { spit } = setup();
      spit(1000, 1); // 플레이어: 7000
      spit(2000, 9); // 관전자: 8000
      const hits = spit(3000, 1); // 플레이어가 또: 플레이어 침만 7000 + 6000 = 13000으로 늘어난다
      expect(hits.map((hit) => [hit.endsAt, hit.byPlayer])).toEqual([
        [1000 + 2 * duration, true],
        [2000 + duration, false],
        [1000 + 2 * duration, true],
      ]);
      // 관전자의 새 침은 플레이어의 쌓인 시간에 더해지지 않는다
      expect(spit(3500, 9).at(-1)!.endsAt).toBe(3500 + duration);
    });
  });
});
