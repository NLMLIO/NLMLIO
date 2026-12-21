export const SHOP_WIN_REWARD = 100;

export const COSMETIC_CATEGORIES = [
  'bell',
  'hand',
  'table',
  'card',
  'nameplate',
  'profile',
] as const;
export type CosmeticCategory = (typeof COSMETIC_CATEGORIES)[number];
export type EquippedCosmetics = Partial<Record<CosmeticCategory, string>>;

export interface ShopItem {
  id: string;
  category: CosmeticCategory;
  name: string;
  description: string;
  price: number;
  color: string;
  accent: string;
}

export interface ShopState {
  balance: number;
  owned: string[];
  equipped: EquippedCosmetics;
}

const ITEMS = [
  {
    id: 'bell-sunset',
    category: 'bell',
    name: '사성구',
    description: '드래곤볼의 네 별을 품은 주황빛 유리 종',
    price: 100,
    color: '#ff9b24',
    accent: '#ffdf78',
  },
  {
    id: 'bell-aurora',
    category: 'bell',
    name: '아크 리액터',
    description: '아이언맨의 수트처럼 푸른 코어가 빛나는 종',
    price: 300,
    color: '#58d8ff',
    accent: '#e0fcff',
  },
  {
    id: 'hand-arcade',
    category: 'hand',
    name: '스파이더 글러브',
    description: '스파이더맨의 거미 문양과 촘촘한 웹 패턴을 담은 장갑',
    price: 200,
    color: '#f04753',
    accent: '#4165cc',
  },
  {
    id: 'hand-frost',
    category: 'hand',
    name: '인피니티 건틀릿',
    description: '타노스의 여섯 스톤이 박힌 황금빛 건틀릿',
    price: 300,
    color: '#d6a343',
    accent: '#a47bff',
  },
  {
    id: 'table-lagoon',
    category: 'table',
    name: '몬스터볼 아레나',
    description: '포켓몬 트레이너의 배틀 필드에 펼쳐진 몬스터볼',
    price: 300,
    color: '#cc454d',
    accent: '#f5ebe1',
  },
  {
    id: 'table-midnight',
    category: 'table',
    name: '그랜드 라인',
    description: '밀짚모자 해적단의 깃발을 따라가는 원피스 항해 지도',
    price: 500,
    color: '#b69b6a',
    accent: '#92c7bb',
  },
  {
    id: 'nameplate-neon',
    category: 'nameplate',
    name: '네온 사인',
    description: '닉네임을 감싸는 라임빛 테두리',
    price: 100,
    color: '#b8ec51',
    accent: '#62debf',
  },
  {
    id: 'nameplate-gold',
    category: 'nameplate',
    name: '골든 라인',
    description: '금빛으로 빛나는 이름 테두리',
    price: 400,
    color: '#f5bc57',
    accent: '#fff0a8',
  },
  {
    id: 'profile-blossom',
    category: 'profile',
    name: '블라썸',
    description: '프로필을 감싸는 분홍빛 꽃잎',
    price: 300,
    color: '#f599c3',
    accent: '#ffd5df',
  },
  {
    id: 'profile-orbit',
    category: 'profile',
    name: '오비트',
    description: '프로필 주위를 도는 별빛 궤도',
    price: 500,
    color: '#a78cff',
    accent: '#74caff',
  },

  {
    id: 'table-mystic',
    category: 'table',
    name: '생텀 포털',
    description: '닥터 스트레인지의 황금 마법진과 에메랄드 차원',
    price: 400,
    color: '#e4aa43',
    accent: '#64d5b1',
  },
  {
    id: 'table-sakura',
    category: 'table',
    name: '귀살대의 밤',
    description: '귀멸의 칼날에서 영감받은 달빛 등나무 정원',
    price: 400,
    color: '#ac8ad7',
    accent: '#edb7df',
  },
  {
    id: 'hand-panther',
    category: 'hand',
    name: '비브라늄 클로',
    description: '블랙 팬서의 은빛 발톱과 보랏빛 에너지',
    price: 400,
    color: '#363246',
    accent: '#ba75ff',
  },
  {
    id: 'hand-pirate',
    category: 'hand',
    name: '해적왕의 주먹',
    description: '루피의 붉은 소매와 패기가 흐르는 손',
    price: 300,
    color: '#c06748',
    accent: '#f5ba47',
  },
  {
    id: 'card-reactor',
    category: 'card',
    name: '스타크 프로토콜',
    description: '아이언맨의 적금색 장갑과 푸른 리액터 회로',
    price: 300,
    color: '#802c36',
    accent: '#72edff',
  },
  {
    id: 'card-pirate',
    category: 'card',
    name: '원티드',
    description: '원피스의 현상수배서와 밀짚모자 해적 문장',
    price: 200,
    color: '#dfc59a',
    accent: '#846039',
  },
  {
    id: 'card-moon',
    category: 'card',
    name: '문 프리즘',
    description: '세일러문의 초승달과 분홍빛 별자리',
    price: 400,
    color: '#362b59',
    accent: '#f5c5df',
  },
] as const satisfies readonly ShopItem[];

/** 상점에서 파는 스킨 목록의 원본. 여기에 추가하면 클라이언트의 그림 표에도 같은 id를 넣어야 타입 검사를 통과한다 */
export const SHOP_ITEMS: readonly ShopItem[] = ITEMS;

/** 종류별 스킨 id. 예: `SkinId<'hand'>` */
export type SkinId<C extends CosmeticCategory> = Extract<
  (typeof ITEMS)[number],
  { category: C }
>['id'];

export function toEquippedCosmetics(value: unknown): EquippedCosmetics {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const stored = value as Record<string, unknown>;
  const result: EquippedCosmetics = {};
  for (const item of SHOP_ITEMS) {
    if (stored[item.category] === item.id) result[item.category] = item.id;
  }
  return result;
}
