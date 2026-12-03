import { CardBack } from './FruitCard';
import { CosmeticName } from '../../components/CosmeticAppearance';
import type { MyPhase } from './game-view';

export function Key({ label }: { label: string }) {
  return <kbd className="key">{label}</kbd>;
}

function phaseLabel(phase: MyPhase, turnNickname?: string, turnSeconds?: number) {
  switch (phase) {
    case 'turn':
      return {
        text: turnSeconds === undefined ? 'YOUR TURN' : `YOUR TURN · ${turnSeconds}s`,
        className: turnSeconds !== undefined && turnSeconds <= 3 ? 'mono danger' : 'mono accent',
      };
    case 'first':
      return { text: '곧 시작 · 첫 차례', className: 'accent' };
    case 'waiting':
      return { text: turnNickname ? `WAITING · ${turnNickname} 차례` : 'WAITING', className: '' };
    case 'judging':
      return { text: 'WAITING', className: 'mono' };
    case 'spectating':
      return { text: '관전 중', className: 'accent' };
  }
}

interface ActionBarProps {
  nickname: string;
  cardSkin?: string;
  nameplate?: string;
  deckCount: number;
  phase: MyPhase;
  turnNickname?: string;
  /** 내 차례의 남은 시간(초) */
  turnSeconds?: number;
  /** 내가 방금 보낸 감정표현 */
  emote?: string;
  emoteKey?: number;
  /** 카드 내기 요청을 보내는 중 */
  playing?: boolean;
  /** 방 나가기 요청을 보내는 중 */
  leaving: boolean;
  /** 종 옮기기 중이면 Space 대신 쓰는 새 키 */
  bellKey?: string;
  /** 해킹을 2번 이상 당했으면 J 대신 쓰는 새 카드 내기 키 */
  playKey?: string;
  smashReady?: boolean;
  receivedPenalty?: boolean;
  onPlayCard: () => void;
  onLeave: () => void;
}

/** 화면 아래 내 상태 바: 내 덱 수, 카드 내기(J), 종(SPACE) 단축키 안내 */
export function ActionBar({
  nickname,
  cardSkin,
  nameplate,
  deckCount,
  phase,
  turnNickname,
  turnSeconds,
  emote,
  emoteKey,
  playing = false,
  leaving,
  bellKey,
  playKey,
  smashReady,
  receivedPenalty,
  onPlayCard,
  onLeave,
}: ActionBarProps) {
  const label = phaseLabel(phase, turnNickname, turnSeconds);
  const spectating = phase === 'spectating';
  return (
    <section className={`action-bar ${phase}`} aria-label="내 상태">
      <div className="my-deck" aria-hidden="true">
        <CardBack skin={cardSkin} />
        <CardBack skin={cardSkin} />
        <CardBack skin={cardSkin} />
      </div>
      {emote && (
        <span key={emoteKey ?? emote} className="player-emote my-emote">
          {emote}
        </span>
      )}
      <div className="action-bar-status">
        <p className={`action-bar-label ${label.className}`}>{label.text}</p>
        <p className="action-bar-name">
          <CosmeticName name={nickname} skin={nameplate} />
          <span className="action-deck-count">
            덱 <b>{deckCount}</b>
            {receivedPenalty && <b className="penalty-credit"> +1</b>}
          </span>
        </p>
      </div>
      <div className="action-bar-control">
        {spectating ? (
          <button
            type="button"
            className="action-button leave"
            disabled={leaving}
            onClick={onLeave}
          >
            {leaving ? '나가는 중…' : '로비로 나가기'}
          </button>
        ) : (
          <button
            type="button"
            className="action-button play"
            aria-keyshortcuts={playKey ?? 'J'}
            disabled={phase !== 'turn' || playing}
            onClick={onPlayCard}
          >
            카드 내기
          </button>
        )}
        {!spectating &&
          (playKey ? (
            <>
              <kbd className="key struck">J</kbd>
              <kbd className="key moved">{playKey}</kbd>
            </>
          ) : (
            <Key label="J" />
          ))}
      </div>
      {!spectating && (
        <>
          <span className="action-bar-divider" aria-hidden="true" />
          <p className="action-bar-control bell-hint">
            {smashReady ? '내려치기' : '종'}{' '}
            {bellKey ? (
              <>
                <kbd className="key struck">SPACE</kbd>
                <kbd className="key moved">{bellKey}</kbd>
              </>
            ) : (
              <Key label="SPACE" />
            )}
          </p>
        </>
      )}
    </section>
  );
}
