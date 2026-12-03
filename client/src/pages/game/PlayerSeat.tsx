import { CosmeticName } from '../../components/CosmeticAppearance';
import { skinProps } from '../../components/skin-props';
import type { CSSProperties } from 'react';
import type { PlayerColor, PlayerView, SeatOutcome } from './game-view';

export function playerColorStyle(color: PlayerColor): CSSProperties {
  const value = color.startsWith('#') ? color : `var(--fruit-${color})`;
  return { '--player-color': value } as CSSProperties;
}

export function PlayerAvatar({
  nickname,
  color,
  profile,
}: {
  nickname: string;
  color: PlayerColor;
  profile?: string;
}) {
  return (
    <span
      className="avatar player-avatar"
      {...skinProps(profile, playerColorStyle(color))}
      aria-hidden="true"
    >
      {nickname.slice(0, 1)}
    </span>
  );
}

function formatSeconds(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

const OUTCOME_BADGE_CLASS: Record<SeatOutcome['tone'], string> = {
  win: 'accent wide',
  misfire: 'danger text',
  receive: 'accent',
};

/** 슬롯 아래 배지는 하나만: 탈락·연결 끊김 > 판정 결과 > 현재 차례 */
function seatBadge(player: PlayerView) {
  if (player.state === 'out') return { className: 'danger', label: 'OUT' };
  if (player.state === 'offline')
    return {
      className: 'offline wide',
      label:
        player.offlineSeconds === undefined
          ? 'OFFLINE'
          : `OFFLINE ${formatSeconds(player.offlineSeconds)}`,
    };
  if (player.outcome)
    return { className: OUTCOME_BADGE_CLASS[player.outcome.tone], label: player.outcome.label };
  if (player.isTurn)
    return {
      className: player.turnSeconds !== undefined && player.turnSeconds <= 3 ? 'danger' : 'accent',
      label: player.turnSeconds === undefined ? 'TURN' : `TURN ${player.turnSeconds}s`,
    };
  return null;
}

/** 테이블 둘레의 다른 플레이어 자리: 아바타·닉네임·남은 카드 수와 상태 배지 */
export function PlayerSeat({
  player,
  growsUp,
  style,
  onSelect,
}: {
  player: PlayerView;
  growsUp: boolean;
  style: CSSProperties;
  /** 대상 지정 중이면 이 자리를 눌러 대상으로 고른다 */
  onSelect?: () => void;
}) {
  const badge = seatBadge(player);
  return (
    <div
      className={`player-seat ${player.state}${player.isTurn ? ' is-turn' : ''}${growsUp ? ' grows-up' : ''}${onSelect ? ' is-targetable' : ''}${player.burning ? ' is-burning' : ''}`}
      style={style}
      data-player-id={player.id}
      {...(onSelect
        ? {
            role: 'button',
            tabIndex: 0,
            'aria-label': `${player.nickname}을(를) 대상으로 고르기`,
            onClick: onSelect,
            onKeyDown: (event: React.KeyboardEvent) => {
              if (event.key === 'Enter') onSelect();
            },
          }
        : {})}
    >
      <div className="player-seat-avatar">
        <PlayerAvatar
          nickname={player.nickname}
          color={player.color}
          profile={player.cosmetics?.profile}
        />
        {player.burning && (
          <span className="seat-flame" role="img" aria-label="아마테라스: 검은 불꽃">
            🔥
          </span>
        )}
        {player.emote && (
          <span key={player.emoteKey ?? player.emote} className="player-emote">
            {player.emote}
          </span>
        )}
      </div>
      <p className="player-seat-name">
        <CosmeticName name={player.nickname} skin={player.cosmetics?.nameplate} />
      </p>
      <p className="deck-count" aria-label={`남은 카드 ${player.deckCount}장`}>
        <span className="deck-icon" aria-hidden="true" />
        {player.deckCount}
      </p>
      {badge && <span className={`seat-badge ${badge.className}`}>{badge.label}</span>}
    </div>
  );
}
