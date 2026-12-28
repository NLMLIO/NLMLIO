/** 입력 길이 제한. 정규식·입력칸·안내 문구가 모두 이 값을 쓴다(FUNC-001-03) */
export const USERNAME_LENGTH = { min: 4, max: 20 } as const;
export const NICKNAME_LENGTH = { min: 2, max: 10 } as const;
export const PASSWORD_LENGTH = { min: 8, max: 64 } as const;

const lengthPattern = ({ min, max }: { min: number; max: number }) => `{${min},${max}}`;

export const USERNAME_PATTERN = new RegExp(`^[a-z0-9]${lengthPattern(USERNAME_LENGTH)}$`);
export const NICKNAME_PATTERN = new RegExp(`^[가-힣a-zA-Z0-9]${lengthPattern(NICKNAME_LENGTH)}$`);
export const PASSWORD_PATTERN = new RegExp(
  `^(?=[\\s\\S]*[a-zA-Z])(?=[\\s\\S]*\\d)[\\s\\S]${lengthPattern(PASSWORD_LENGTH)}$`,
);

export const ROOM_CODE_LENGTH = 6;
export const ROOM_CODE_PATTERN = new RegExp(`^\\d{${ROOM_CODE_LENGTH}}$`);
export const ROOM_NAME_MAX_LENGTH = 20;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
export const MAX_SPECTATORS = 10;
/** 참가자와 관전자를 합한 방 전체 정원(6 + 10). */
export const MAX_ROOM_SIZE = MAX_PLAYERS + MAX_SPECTATORS;

/** 앞뒤 공백을 뺀 방 이름이 1~20자인지 */
export function validRoomName(value: string): boolean {
  const name = value.trim();
  return name.length >= 1 && name.length <= ROOM_NAME_MAX_LENGTH;
}

/** 채팅 메시지 최대 길이(FUNC-004-01) */
export const CHAT_MAX_LENGTH = 200;

/** 글로벌 랭킹 목록에 보이는 최대 순위(FUNC-007-01). 그 밖의 내 순위는 목록 아래에 따로 보인다. */
export const RANKING_LIMIT = 100;
