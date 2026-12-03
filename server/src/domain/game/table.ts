import { Fruit } from '@nlmlio/shared';
import { Card } from '../card/deck';

export class Table {
  private readonly stacks = new Map<number, Card[]>();
  /** 테이블을 떠난 과일 6개 카드가 대신했던 원래 카드와 그 주인. `drainReturned`로 한 번에 가져간다 */
  private returned: { userId: number; card: Card }[] = [];
  constructor(userIds: number[]) {
    for (const id of userIds) this.stacks.set(id, []);
  }
  play(userId: number, card: Card): void {
    this.stacks.get(userId)!.unshift(card);
  }
  cards(userId: number): readonly Card[] {
    return this.stacks.get(userId) ?? [];
  }
  remove(userId: number): Card[] {
    const cards = this.stacks.get(userId) ?? [];
    this.stacks.set(userId, []);
    // 판정으로 옮겨지는 카드의 금칠은 사라진다. 과일 6개 카드는 사라지고, 대신했던 원래 카드는 낸 사람에게 돌아간다.
    for (const card of cards) {
      card.ungild();
      card.unboost();
    }
    this.queueReturn(userId, cards);
    return cards.filter((card) => !card.special);
  }
  private queueReturn(userId: number, cards: readonly Card[]): void {
    for (const card of cards)
      if (card.special && card.origin) this.returned.push({ userId, card: card.origin });
  }
  /** 테이블을 떠난 특수 카드가 대신했던 원래 카드(주인 포함). 한 번 가져가면 비워진다 */
  drainReturned(): { userId: number; card: Card }[] {
    const returned = this.returned;
    this.returned = [];
    return returned;
  }
  /** 도르마무: 테이블 카드 전체의 복사본(사람별, 맨 위가 앞) */
  snapshot(): Map<number, Card[]> {
    return new Map([...this.stacks].map(([id, cards]) => [id, [...cards]]));
  }
  restore(stacks: ReadonlyMap<number, readonly Card[]>): void {
    for (const id of this.stacks.keys()) this.stacks.set(id, [...(stacks.get(id) ?? [])]);
    this.returned = [];
  }
  /** 안해: 테이블을 모두 비운다 */
  clear(): void {
    for (const id of this.stacks.keys()) this.stacks.set(id, []);
    this.returned = [];
  }
  /** 판정이 났다. 테이블에 남은 과일 6개 카드는 성공·오발과 상관없이 사라지고 원래 카드는 낸 사람에게 돌아간다 */
  discardSpecial(): void {
    for (const [id, cards] of this.stacks) {
      this.queueReturn(id, cards);
      this.stacks.set(
        id,
        cards.filter((card) => !card.special),
      );
    }
  }
  collect(): Card[] {
    return [...this.stacks.keys()].flatMap((id) => this.remove(id));
  }
  totals(): Record<Fruit, number> {
    const totals: Record<Fruit, number> = { STRAWBERRY: 0, BANANA: 0, LIME: 0, PLUM: 0 };
    for (const cards of this.stacks.values())
      if (cards[0]) totals[cards[0].fruit] += cards[0].count;
    return totals;
  }
}
