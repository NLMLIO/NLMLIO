import { useRef, type CSSProperties, type ReactNode } from 'react';
import { useFitScale } from '../../hooks/use-fit-scale';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from './game-view';

/**
 * 1440×900 디자인 좌표계로 그린 게임 화면을 창에 들어가는 가장 큰 배율로 비율 그대로 확대·축소한다.
 * 창이 16:10과 다르면 남는 폭이나 높이만큼 화면을 늘려 여백 없이 채운다. 보드는 채팅 왼쪽 영역의
 * 가운데에 두고 채팅은 늘어난 높이 전체를 쓴다.
 */
export function GameFrame({ children }: { children: ReactNode }) {
  const viewport = useRef<HTMLDivElement>(null);
  const { scale, stageWidth, stageHeight } = useFitScale(SCREEN_WIDTH, SCREEN_HEIGHT, viewport);
  return (
    <div className="game-viewport" ref={viewport}>
      <div className="game-fit" style={{ width: stageWidth * scale, height: stageHeight * scale }}>
        <div
          className="game-frame"
          style={
            {
              '--game-scale': scale,
              '--stage-width': `${stageWidth}px`,
              '--stage-height': `${stageHeight}px`,
            } as CSSProperties
          }
        >
          {children}
        </div>
      </div>
    </div>
  );
}
