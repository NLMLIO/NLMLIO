import { CHAT_MAX_LENGTH, ErrorCode, MIN_PLAYERS } from '@nlmlio/shared';
import type { AuthResponse, ErrorResponse } from '@nlmlio/shared';

/** 토큰을 다시 발급받으면 풀리는 오류 */
const TOKEN_ERRORS: readonly string[] = [ErrorCode.TOKEN_EXPIRED, ErrorCode.TOKEN_INVALID];
export const isTokenError = (code: string): boolean => TOKEN_ERRORS.includes(code);

let accessToken = '';
let refreshing: Promise<AuthResponse> | null = null;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly detail: ErrorResponse,
  ) {
    super(detail.message ?? detail.code);
  }
}

export function setAccessToken(token: string): void {
  accessToken = token;
  window.dispatchEvent(new Event('nlmlio:access-token'));
}

export function getAccessToken(): string {
  return accessToken;
}

async function parse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;
  const body = await response.json();
  if (!response.ok) throw new ApiError(response.status, body as ErrorResponse);
  return body as T;
}

async function sessionLock<T>(action: () => Promise<T>): Promise<T> {
  return navigator.locks ? navigator.locks.request('nlmlio:session-cookie', action) : action();
}

export function accessExpiresAt(): number {
  try {
    const encoded = accessToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(encoded));
    return typeof exp === 'number' ? exp * 1000 : 0;
  } catch {
    return 0;
  }
}

async function requestRefresh(): Promise<AuthResponse> {
  // Web Locks가 없는 LAN HTTP 환경에서도 회전된 공용 쿠키로 재시도한다.
  for (let attempt = 0; ; attempt++) {
    try {
      const session = await parse<AuthResponse>(
        await fetch('/api/auth/refresh', {
          method: 'POST',
          credentials: 'same-origin',
        }),
      );
      setAccessToken(session.accessToken);
      return session;
    } catch (error) {
      if (navigator.locks || !(error instanceof ApiError) || error.status !== 401 || attempt >= 2)
        throw error;
      await new Promise((resolve) => setTimeout(resolve, (attempt + 1) * 500));
    }
  }
}

export async function refreshSession(): Promise<AuthResponse> {
  refreshing ??= sessionLock(requestRefresh).finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export async function api<T>(path: string, options: RequestInit = {}, retry = true): Promise<T> {
  try {
    const execute = async () =>
      parse<T>(
        await fetch(`/api${path}`, {
          ...options,
          credentials: 'same-origin',
          headers: {
            ...(options.body ? { 'Content-Type': 'application/json' } : {}),
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
            ...options.headers,
          },
        }),
      );
    return await (['/auth/login', '/auth/logout'].includes(path)
      ? sessionLock(execute)
      : execute());
  } catch (error) {
    if (
      retry &&
      !path.startsWith('/auth/') &&
      error instanceof ApiError &&
      isTokenError(error.detail.code)
    ) {
      try {
        await refreshSession();
      } catch (refreshError) {
        if (refreshError instanceof ApiError && refreshError.status === 401) {
          setAccessToken('');
          window.dispatchEvent(new Event('nlmlio:session-expired'));
        }
        throw refreshError;
      }
      return api<T>(path, options, false);
    }
    throw error;
  }
}

const MESSAGES: Partial<Record<ErrorCode, string>> = {
  VALIDATION_FAILED: '입력값의 형식과 길이를 확인해주세요.',
  INVALID_CREDENTIALS: '아이디 또는 비밀번호가 맞지 않습니다.',
  NICKNAME_TAKEN: '이미 사용 중인 닉네임입니다.',
  USERNAME_TAKEN: '이미 가입된 아이디입니다.',
  TOKEN_EXPIRED: '로그인이 만료되었습니다. 다시 로그인해주세요.',
  TOKEN_INVALID: '다시 로그인해주세요.',
  ALREADY_IN_ROOM: '이미 다른 방에 참가 중입니다.',
  NOT_IN_ROOM: '참가 중인 방이 없습니다.',
  ROOM_NOT_FOUND: '없는 방 코드예요. 코드를 다시 확인해주세요.',
  ROOM_FULL: '자리가 가득 찼어요.',
  ROOM_IN_GAME: '게임 진행 중에는 이 작업을 할 수 없어요.',
  NOT_ROOM_HOST: '방장만 할 수 있어요.',
  NOT_ENOUGH_PLAYERS: `참가자가 ${MIN_PLAYERS}명 이상이어야 시작할 수 있어요.`,
  USER_NOT_FOUND: '이미 방을 나간 회원이에요.',
  CHAT_TOO_LONG: `메시지는 1~${CHAT_MAX_LENGTH}자로 보내주세요.`,
  RATE_LIMITED: '너무 빨리 보내고 있어요. 잠시 후 다시 보내주세요.',
  NOT_YOUR_TURN: '내 차례가 아니에요.',
  SPECTATOR_FORBIDDEN: '관전 중에는 카드를 내거나 종을 칠 수 없어요.',
  GAME_NOT_FOUND: '진행 중인 게임이 없어요.',
  SHOP_INSUFFICIENT_FUNDS: '코인이 부족해요. 잔액을 다시 확인해주세요.',
  SHOP_NOT_OWNED: '보유한 스킨만 장착할 수 있어요.',
  GAME_ENDED: '이미 끝난 게임이에요.',
  GAME_NOT_FINISHED: '아직 게임이 진행 중이에요.',
  GAME_RESULT_PENDING: '결과를 저장하는 중이에요. 잠시 후 다시 시도해주세요.',
  INTERNAL_ERROR: '요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.',
};

export function codeMessage(code: ErrorCode): string {
  return MESSAGES[code] ?? '요청을 처리하지 못했습니다.';
}

export function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return '서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.';
  return codeMessage(error.detail.code);
}
