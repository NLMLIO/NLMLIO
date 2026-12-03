import { create } from 'zustand';
import {
  GamePlayerStatus,
  GameStatus,
  SkillId,
  SKILL_CAST_MS,
  SPIT_COVER_MS,
  SPIT_DRIP_MS,
} from '@nlmlio/shared';
import type {
  GameAction,
  GameActionEvent,
  GameCard,
  GameSnapshot,
  GameStateEvent,
  SkillStateEvent,
} from '@nlmlio/shared';

type BellAction = Extract<GameAction, { kind: 'bell' }>;
type SkillAction = Extract<GameAction, { kind: 'skill' }>;

/** 서버가 알린 스킬 사용. 화면 위쪽 알림을 잠깐 띄우는 데 쓴다 */
/**
 * 침 한 번: 끝나는 시각(내 시계)과 겹친 순서. 플레이어가 뱉은 침(`byPlayer`)은 시간이 쌓여 한꺼번에 끝나고,
 * 관전자가 뱉은 침은 각자 제 시간에 끝난다. 끝나기 `SPIT_DRIP_MS` 전부터 흘러내린다.
 */
export interface SpitHit {
  key: number;
  endsAt: number;
  layer: number;
  byPlayer: boolean;
}

export interface SkillCastEvent {
  id: number;
  action: SkillAction;
  /** 이 브라우저가 받은 시각 */
  castAt: number;
}

/** 서버가 보낸 종 판정. 판정 직전 테이블(서버가 보낸 공개 카드)을 함께 기억해 화면이 근거를 보여 준다. */
export interface BellEvent {
  id: number;
  receivedAt: number;
  action: BellAction;
  /** 판정 직전 각 플레이어의 맨 위 공개 카드 */
  tableBefore: { userId: number; card: GameCard }[];
}

/** 플레이어가 마지막으로 공개한 카드. 뒤집기 애니메이션(key)과 '자동' 표시에 쓴다. */
export interface CardEvent {
  id: number;
  automatic: boolean;
}

interface GameState {
  snapshot: GameSnapshot | null;
  lastBell: BellEvent | null;
  recentSkills: SkillCastEvent[];
  /** 맞은 사람 → 아직 끝나지 않은 침(오래된 것부터). 연속으로 맞으면 겹친다. `layer`는 겹친 자리를 정한다 */
  spitHits: Record<number, SpitHit[]>;
  /** 플레이어별 마지막 카드 공개. 그 플레이어가 새 카드를 낼 때만 바뀐다 */
  lastCards: Record<number, CardEvent>;
  /** 연결이 끊긴 플레이어별로 끊김 이벤트를 받은 이 브라우저 시각 */
  offlineSince: Record<number, number>;
  /** 서버 시각 − 이 브라우저 시각 추정치(스냅샷의 serverTime으로 잰다). 턴 마감 시각을 남은 초로 바꿀 때 쓴다 */
  clockOffset: number;
  /** 내 보유 스킬과 선택 후보(`game:skills`, 본인에게만 온다) */
  skills: SkillStateEvent | null;
  /** 결과 확인 뒤 대기실로 돌아간 게임. 이 게임의 종료 스냅샷이 늦게 와도 다시 띄우지 않는다 */
  returnedGameId: string | null;
}

let nextId = 1;

/**
 * 서버가 보낸 게임 상태의 거울(CLAUDE.md 6.6). 소켓 이벤트로만 바꾸고 규칙은 계산하지 않는다.
 * 오래된 이벤트는 서버가 붙인 revision으로 걸러낸다.
 */
export const useGameStore = create<GameState>(() => ({
  snapshot: null,
  lastBell: null,
  recentSkills: [],
  spitHits: {},
  lastCards: {},
  offlineSince: {},
  clockOffset: 0,
  skills: null,
  returnedGameId: null,
}));

export const gameActions = {
  /** `game:state`. null이면 이 회원에게 보여 줄 게임이 없다 */
  state(event: GameStateEvent | null) {
    useGameStore.setState((state) => {
      const prev = state.snapshot;
      if (!event) {
        return {
          snapshot: null,
          lastBell: null,
          recentSkills: [],
          spitHits: {},
          lastCards: {},
          offlineSince: {},
          skills: null,
          returnedGameId: prev?.status === GameStatus.ENDED ? prev.gameId : state.returnedGameId,
        };
      }
      // 전송 지연만큼 늦게 재지만, 재접속·동기화로 받은 진행 중 스냅샷에서도 같은 기준으로 잴 수 있다.
      const clockOffset = event.serverTime - Date.now();
      const { serverTime: _sentAt, ...next } = event;
      if (next.gameId === state.returnedGameId && next.status === GameStatus.ENDED)
        return { clockOffset };
      const sameGame = prev?.gameId === next.gameId;
      if (sameGame && next.revision < prev.revision) return { clockOffset };
      const offlineSince = Object.fromEntries(
        next.players
          .filter((player) => !player.connected)
          .map((player) => [player.userId, state.offlineSince[player.userId] ?? Date.now()]),
      );
      return {
        snapshot: next,
        clockOffset,
        offlineSince,
        ...(sameGame
          ? {}
          : {
              lastBell: null,
              recentSkills: [],
              spitHits: {},
              lastCards: {},
              skills: null,
              returnedGameId: null,
            }),
      };
    });
  },
  /** `game:skills`. 내 보유 스킬과 후보. null이면 스킬 상태가 없다 */
  skills(event: SkillStateEvent | null) {
    useGameStore.setState({ skills: event });
  },
  /** `game:action`. 받아들였으면 true(효과음·로그에 쓴다), 지난 이벤트면 false */
  action(event: GameActionEvent): boolean {
    const { snapshot } = useGameStore.getState();
    if (!snapshot || snapshot.gameId !== event.gameId || event.revision <= snapshot.revision)
      return false;
    switch (event.kind) {
      case 'card':
        useGameStore.setState((state) => ({
          lastCards: {
            ...state.lastCards,
            [event.userId]: { id: nextId++, automatic: event.automatic },
          },
        }));
        break;
      case 'bell':
        useGameStore.setState({
          lastBell: {
            id: nextId++,
            receivedAt: Date.now(),
            action: event,
            tableBefore: snapshot.players.flatMap((player) =>
              player.topCard ? [{ userId: player.userId, card: player.topCard }] : [],
            ),
          },
        });
        break;
      case 'connection':
        useGameStore.setState((state) => {
          const { [event.userId]: _back, ...rest } = state.offlineSince;
          return {
            offlineSince: event.connected ? rest : { ...rest, [event.userId]: Date.now() },
          };
        });
        break;
      case 'skill':
        useGameStore.setState((state) => {
          const lastSkill = { id: nextId++, action: event, castAt: Date.now() };
          const recentSkills = [
            lastSkill,
            ...state.recentSkills.filter((cast) => lastSkill.castAt - cast.castAt < SKILL_CAST_MS),
          ];
          if (event.skillId === SkillId.SPIT && event.targetUserId !== null) {
            // 침은 서버 상태가 없는 연출이라 쓴 사람이 플레이어인지는 받아 둔 스냅샷으로 가른다(탈락·관전은 관전자).
            const caster = state.snapshot?.players.find((entry) => entry.userId === event.userId);
            const byPlayer = caster?.status === GamePlayerStatus.ACTIVE;
            const active = (state.spitHits[event.targetUserId] ?? []).filter(
              (hit) => hit.endsAt > lastSkill.castAt,
            );
            const duration = SPIT_COVER_MS + SPIT_DRIP_MS;
            // 플레이어의 침은 남은 시간 위에 새 침의 시간을 더해 쌓고, 쌓인 침 전부가 그때 함께 사라진다.
            // 관전자의 침은 너무 세지 않게 쌓지 않고, 맞은 때부터 각자 제 시간에 사라진다.
            const stackedEnd =
              Math.max(
                lastSkill.castAt,
                ...active.filter((hit) => hit.byPlayer).map((hit) => hit.endsAt),
              ) + duration;
            const endsAt = byPlayer ? stackedEnd : lastSkill.castAt + duration;
            return {
              recentSkills,
              spitHits: {
                ...state.spitHits,
                [event.targetUserId]: [
                  ...active.map((hit) => (byPlayer && hit.byPlayer ? { ...hit, endsAt } : hit)),
                  {
                    key: lastSkill.id,
                    endsAt,
                    byPlayer,
                    layer: active.length ? active[active.length - 1].layer + 1 : 0,
                  },
                ],
              },
            };
          }
          if (event.skillId === SkillId.RESET)
            return {
              recentSkills: [lastSkill],
              lastBell: null,
              lastCards: {},
              spitHits: {},
            };
          if (event.skillId === SkillId.DORMAMMU) return { recentSkills, lastBell: null };
          return { recentSkills };
        });
        break;
      case 'departed':
        break;
    }
    return true;
  },
};
