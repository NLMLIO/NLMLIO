import { useRef, useState } from 'react';
import {
  COSMETIC_CATEGORIES,
  SHOP_ITEMS,
  SHOP_WIN_REWARD,
  type CosmeticCategory,
  type ShopItem,
  type ShopState,
} from '@nlmlio/shared';
import { errorMessage } from '../../api/http';
import { equipItem, purchaseItem } from '../../api/shop';
import { CosmeticName } from '../../components/CosmeticAppearance';
import { skinProps } from '../../components/skin-props';
import { PageState } from '../../components/PageState';
import { useApiResource } from '../../hooks/use-api-resource';
import { ThemedBell } from '../../components/ThemedBell';
import { ThemedHandArt } from '../../components/ThemedHandArt';
import { FruitCard, CardBack } from '../game/FruitCard';
import { ThemedTable } from '../../components/ThemedTable';
import '../../styles/shop.css';

const CATEGORIES: Record<CosmeticCategory, string> = {
  bell: '종',
  hand: '손',
  table: '테이블',
  card: '카드',
  nameplate: '이름 테두리',
  profile: '프로필 장식',
};

function Coin() {
  return <i className="shop-coin" aria-hidden="true" />;
}

function Preview({ item, nickname }: { item: ShopItem; nickname: string }) {
  return (
    <div
      className={`shop-preview preview-${item.category}`}
      {...skinProps(item.id)}
      role="img"
      aria-label={`${item.name} 미리보기 · ${item.description}`}
    >
      {item.category === 'bell' && (
        <span className="sample-bell">
          <ThemedBell skin={item.id} />
        </span>
      )}
      {item.category === 'hand' && (
        <span className="sample-hand">
          <ThemedHandArt skin={item.id} />
        </span>
      )}
      {item.category === 'table' && <ThemedTable skin={item.id} className="sample-themed-table" />}
      {item.category === 'card' && (
        <div className="shop-card-pair">
          <CardBack skin={item.id} />
          <FruitCard skin={item.id} card={{ fruit: 'STRAWBERRY', count: 3 }} />
        </div>
      )}
      {item.category === 'nameplate' && (
        <div className="sample-nameplate">
          <CosmeticName name={nickname} skin={item.id} />
        </div>
      )}
      {item.category === 'profile' && (
        <span className="sample-profile player-avatar" {...skinProps(item.id)}>
          {Array.from(nickname)[0]}
        </span>
      )}
    </div>
  );
}

export function ShopPage({ nickname }: { nickname: string }) {
  const { data, error, loading, reload, setData } = useApiResource<ShopState>('/shop');
  const [category, setCategory] = useState<CosmeticCategory | 'all'>('all');
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [busyItem, setBusyItem] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const inFlight = useRef(false);

  async function choose(item: ShopItem) {
    if (!data || inFlight.current) return;
    const owned = data.owned.includes(item.id);
    const equipped = data.equipped[item.category] === item.id;
    if (!owned && data.balance < item.price) return;
    inFlight.current = true;
    setBusyItem(item.id);
    setMessage('');
    try {
      const result = owned
        ? await equipItem(item.category, equipped ? null : item.id)
        : await purchaseItem(item.id);
      setData(result);
      setMessage(
        owned
          ? `${item.name} ${equipped ? '장착을 해제했어요.' : '스킨을 장착했어요.'}`
          : `${item.name} 구매 완료! 장착하기를 누르면 적용돼요.`,
      );
    } catch (cause) {
      setMessage(errorMessage(cause));
      reload();
    } finally {
      inFlight.current = false;
      setBusyItem(null);
    }
  }

  const filtered = SHOP_ITEMS.filter(
    (item) =>
      (category === 'all' || category === item.category) &&
      (!ownedOnly || data?.owned.includes(item.id)),
  );
  return (
    <main className="shop-page">
      <header className="shop-heading">
        <div>
          <h1>스킨 상점</h1>
          <p>
            게임에서 1등을 하면 <strong>{SHOP_WIN_REWARD}코인</strong>을 받아요.
          </p>
        </div>
        <div className="shop-wallet">
          <Coin />
          <div>
            <span>보유 코인</span>
            <strong>{data ? data.balance.toLocaleString('ko-KR') : '—'}</strong>
          </div>
        </div>
      </header>
      <PageState loading={loading} error={error} retry={reload} />
      <p className="shop-status" role="status">
        {message}
      </p>
      {data && !loading && !error && (
        <>
          <div className="shop-tools">
            <div className="shop-categories" role="group" aria-label="상품 종류">
              {(['all', ...COSMETIC_CATEGORIES] as const).map((key) => (
                <button
                  type="button"
                  key={key}
                  aria-pressed={category === key}
                  onClick={() => setCategory(key)}
                >
                  {key === 'all' ? '전체' : CATEGORIES[key]}
                </button>
              ))}
            </div>
            <label className="shop-owned-toggle">
              <input
                type="checkbox"
                checked={ownedOnly}
                onChange={(e) => setOwnedOnly(e.target.checked)}
              />
              보유한 스킨만
            </label>
          </div>
          {filtered.length === 0 ? (
            <p className="shop-empty">여기에 보유한 스킨이 없어요.</p>
          ) : (
            <ul className="shop-catalog">
              {filtered.map((item) => {
                const owned = data.owned.includes(item.id);
                const equipped = data.equipped[item.category] === item.id;
                const shortfall = item.price - data.balance;
                const disabled = busyItem !== null || (!owned && shortfall > 0);
                const action =
                  busyItem === item.id
                    ? '처리 중…'
                    : equipped
                      ? '장착 해제'
                      : owned
                        ? '장착하기'
                        : shortfall > 0
                          ? `${shortfall}코인 부족`
                          : '구매하기';
                return (
                  <li className="shop-item" key={item.id}>
                    <div className="shop-art">
                      <Preview item={item} nickname={nickname} />
                      {owned && (
                        <span className={`shop-ownership ${equipped ? 'is-equipped' : ''}`}>
                          {equipped ? '장착 중' : '보유 중'}
                        </span>
                      )}
                    </div>
                    <div className="shop-details">
                      <small>{CATEGORIES[item.category]}</small>
                      <h2>{item.name}</h2>
                      <p>{item.description}</p>
                      <div className="shop-actions">
                        <span className="shop-price">
                          <Coin />
                          {item.price.toLocaleString('ko-KR')}
                          <span className="shop-unit">코인</span>
                        </span>
                        <button
                          type="button"
                          className={equipped ? 'equipped' : ''}
                          disabled={disabled}
                          aria-label={`${item.name} ${action}`}
                          onClick={() => void choose(item)}
                        >
                          {action}
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </main>
  );
}
