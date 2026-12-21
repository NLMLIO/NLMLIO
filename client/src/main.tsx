import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { preloadSounds } from './audio/sounds';

// 효과음은 앱 시작 시 미리 불러 둔다(FUNC-005-14).
preloadSounds();

// 카드·종 그림이 끌려 나와 화면을 가리지 않게 한다. 글 드래그·복사는 그대로 둔다.
document.addEventListener('dragstart', (event) => {
  if (event.target instanceof HTMLImageElement) event.preventDefault();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
