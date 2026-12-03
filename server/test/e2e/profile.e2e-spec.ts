import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { SHOP_ITEMS, SHOP_WIN_REWARD } from '@nlmlio/shared';
import type { AuthResponse, PublicUser, SettleGameInput } from '@nlmlio/shared';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/common/configure-app';
import { loadEnvFiles } from '../../src/config/env';
import { PrismaService } from '../../src/infra/database/prisma.service';
import { GameResultService } from '../../src/modules/game/game-result.service';
import { SessionService } from '../../src/common/security/session.service';

describe('마이페이지·전적 실제 PostgreSQL/Redis 통합', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let settlement: GameResultService;
  let me: PublicUser;
  let other: PublicUser;
  const extraAccounts: PublicUser[] = [];
  let auth: AuthResponse;
  let cookie: string;
  const suffix = Date.now().toString(36);
  const username = `u${suffix}`;
  const password = 'TestPassword123';
  const gamePrefix = `e2e-${suffix}`;

  beforeAll(async () => {
    loadEnvFiles();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    settlement = app.get(GameResultService);
    me = await signup(username, `나${suffix}`);
    other = await signup(`v${suffix}`, `너${suffix}`);
    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username, password })
      .expect(200);
    auth = response.body;
    cookie = response.headers['set-cookie'][0].split(';')[0];
  }, 30000);

  afterAll(async () => {
    if (prisma) {
      await prisma.gameResult.deleteMany({ where: { gameId: { startsWith: gamePrefix } } });
      await prisma.game.deleteMany({ where: { id: { startsWith: gamePrefix } } });
      for (const account of [me, other, ...extraAccounts].filter(Boolean))
        await app.get(SessionService).revokeAll(account.id);
      await prisma.user.deleteMany({
        where: { id: { in: [me, other, ...extraAccounts].filter(Boolean).map((user) => user.id) } },
      });
    }
    if (app) await app.close();
  });

  async function signup(login: string, nickname: string): Promise<PublicUser> {
    const check = await request(app.getHttpServer())
      .get('/api/auth/nickname')
      .query({ nickname })
      .expect(200);
    const result = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        username: login,
        password,
        nickname,
        nicknameCheckToken: check.body.checkToken,
      })
      .expect(201);
    return result.body;
  }

  function get(path: string) {
    return request(app.getHttpServer())
      .get(`/api${path}`)
      .auth(auth.accessToken, { type: 'bearer' });
  }
  function patch(body: object) {
    return request(app.getHttpServer())
      .patch('/api/users/me')
      .auth(auth.accessToken, { type: 'bearer' })
      .send(body);
  }
  function game(id: string, rank = 1): SettleGameInput {
    return {
      gameId: `${gamePrefix}-${id}`,
      roomCode: '123456',
      roomName: `실제 게임 ${id}`,
      startedAt: '2026-10-20T00:00:00Z',
      endedAt: `2026-10-20T00:${id === 'one' ? '10' : '20'}:00Z`,
      players: [
        { userId: me.id, rank, departed: false, bellSuccess: 7, bellFail: 3, reactionSumMs: 2940 },
        {
          userId: other.id,
          rank: rank === 1 ? 2 : 1,
          departed: false,
          bellSuccess: 2,
          bellFail: 1,
          reactionSumMs: 1000,
        },
      ],
    };
  }

  it('인증 없이 또는 임의 사용자 헤더로 개인 정보를 읽을 수 없다', async () => {
    await request(app.getHttpServer())
      .get('/api/users/me/dashboard')
      .set('x-user-id', String(me.id))
      .expect(401);
  });

  it('빈 계정 통계와 비밀번호 비노출을 확인한다', async () => {
    const response = await get('/users/me/dashboard').expect(200);
    expect(response.body.stats).toMatchObject({
      totalGames: 0,
      winRate: 0,
      averageReactionMs: null,
    });
    expect(response.body.user.passwordHash).toBeUndefined();
    const rows = await get('/users/me/history').expect(200);
    expect(rows.body.items).toEqual([]);
    const ranking = await get('/ranking').expect(200);
    expect(ranking.body.items).toHaveLength(2);
    expect(ranking.body.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ userId: me.id, wins: 0, losses: 0 }),
        expect.objectContaining({ userId: other.id, wins: 0, losses: 0 }),
      ]),
    );
  });

  it('중복 확인을 하지 않거나 다른 닉네임 확인 토큰으로 저장할 수 없다', async () => {
    await patch({ nickname: `새${suffix}` }).expect(400);
    const check = await request(app.getHttpServer())
      .get('/api/auth/nickname')
      .query({ nickname: `새${suffix}` })
      .expect(200);
    await patch({ nickname: `또${suffix}`, nicknameCheckToken: check.body.checkToken }).expect(400);
  });

  it('중복 닉네임과 null 입력, 없는 필드를 거부한다', async () => {
    const check = await request(app.getHttpServer())
      .get('/api/auth/nickname')
      .query({ nickname: other.nickname })
      .expect(200);
    expect(check.body.available).toBe(false);
    await patch({ nickname: null }).expect(400);
    await patch({ email: `new${username}@example.com` }).expect(400);
    await patch({ userId: other.id }).expect(400);
  });

  it('닉네임 확인 후 변경을 저장한다', async () => {
    const nickname = `새${suffix}`;
    const check = await request(app.getHttpServer())
      .get('/api/auth/nickname')
      .query({ nickname })
      .expect(200);
    const response = await patch({
      nickname,
      nicknameCheckToken: check.body.checkToken,
    }).expect(200);
    expect(response.body.user.nickname).toBe(nickname);
    expect(response.body.requiresLogin).toBe(false);
  });

  it('결과를 1회 정산하고 누적 통계·최신순 페이지 조회에 반영한다', async () => {
    expect(await settlement.settle(game('one'))).toEqual({ saved: true });
    expect(await settlement.settle(game('one'))).toEqual({ saved: false });
    await settlement.settle(game('two', 2));
    expect((await get('/shop').expect(200)).body.balance).toBe(SHOP_WIN_REWARD);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: other.id } })).coins).toBe(
      SHOP_WIN_REWARD,
    );
    const response = await get('/users/me/dashboard').expect(200);
    expect(response.body.user.point).toBeUndefined();
    expect(response.body.stats).toMatchObject({
      totalGames: 2,
      wins: 1,
      losses: 1,
      winRate: 50,
      bellSuccessRate: 70,
      averageReactionMs: 420,
      bellFail: 6,
    });
    const first = await get('/users/me/history?page=1&pageSize=1').expect(200);
    const second = await get('/users/me/history?page=2&pageSize=1').expect(200);
    expect(first.body.total).toBe(2);
    expect(first.body.items[0].gameId).toBe(`${gamePrefix}-two`);
    expect(second.body.items[0].gameId).toBe(`${gamePrefix}-one`);
    expect(first.body.items[0].point).toBeUndefined();
    await get('/users/me/history?page=0').expect(400);
  });

  it('동시 구매 재시도는 한 번만 차감하고, 보유한 상품만 장착·해제한다', async () => {
    const post = (path: string, body: object) =>
      request(app.getHttpServer())
        .post(`/api/shop/${path}`)
        .auth(auth.accessToken, { type: 'bearer' })
        .send(body);
    const first = SHOP_ITEMS.find((item) => item.price === SHOP_WIN_REWARD)!;
    const second = SHOP_ITEMS.find((item) => item.category !== first.category)!;
    const purchase = { itemId: first.id };
    const equip = { itemId: first.id, category: first.category };

    await request(app.getHttpServer()).post('/api/shop/purchase').send(purchase).expect(401);
    await post('purchase', { ...purchase, price: 0 }).expect(400);
    await post('purchase', { itemId: 'invalid-item' }).expect(400);
    await post('equip', equip).expect(403);
    expect((await get('/shop').expect(200)).body).toEqual({
      balance: SHOP_WIN_REWARD,
      owned: [],
      equipped: {},
    });
    const bought = await Promise.all([
      post('purchase', purchase).expect(200),
      post('purchase', purchase).expect(200),
    ]);
    expect(bought[0].body).toEqual({ balance: 0, owned: [first.id], equipped: {} });
    expect(bought[1].body).toEqual(bought[0].body);
    await post('purchase', { itemId: second.id }).expect(409);
    await post('equip', { ...equip, category: second.category }).expect(400);
    await post('equip', { category: first.category }).expect(400);
    await post('equip', equip).expect(200);
    const equipped = { [first.category]: first.id };
    expect((await get('/shop').expect(200)).body.equipped).toEqual(equipped);
    expect((await get('/users/me/dashboard').expect(200)).body.cosmetics).toEqual(equipped);
    const room = await request(app.getHttpServer())
      .post('/api/rooms')
      .auth(auth.accessToken, { type: 'bearer' })
      .send({ roomName: '스킨 확인' })
      .expect(201);
    expect(room.body.members[0].cosmetics).toEqual(equipped);
    expect((await post('equip', { ...equip, itemId: null }).expect(200)).body).toEqual(
      bought[0].body,
    );
    expect((await get('/rooms/me').expect(200)).body.room.members[0].cosmetics ?? {}).toEqual({});
    await request(app.getHttpServer())
      .post('/api/rooms/me/leave')
      .auth(auth.accessToken, { type: 'bearer' })
      .expect(204);
  });

  it('서로 다른 상품을 동시에 구매해도 잔액을 초과할 수 없다', async () => {
    const session = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: other.username, password })
      .expect(200);
    const [first, second] = SHOP_ITEMS.filter((item) => item.price === SHOP_WIN_REWARD);
    const attempts = await Promise.all(
      [first, second].map((item) =>
        request(app.getHttpServer())
          .post('/api/shop/purchase')
          .auth(session.body.accessToken, { type: 'bearer' })
          .send({ itemId: item.id }),
      ),
    );
    expect(attempts.map((result) => result.status).sort()).toEqual([200, 409]);
    expect(attempts.find((result) => result.status === 409)?.body.code).toBe(
      'SHOP_INSUFFICIENT_FUNDS',
    );
    const response = await request(app.getHttpServer())
      .get('/api/shop')
      .auth(session.body.accessToken, { type: 'bearer' })
      .expect(200);
    expect(response.body.balance).toBe(0);
    expect(response.body.owned).toEqual([attempts[0].status === 200 ? first.id : second.id]);
  });

  it('동시 중복 정산도 1회만 저장한다', async () => {
    const before = (await get('/shop').expect(200)).body.balance;
    const input = game('race');
    const results = await Promise.all([settlement.settle(input), settlement.settle(input)]);
    expect(results.filter((result) => result.saved)).toHaveLength(1);
    expect((await get('/shop').expect(200)).body.balance).toBe(before + SHOP_WIN_REWARD);
    expect(await prisma.gameResult.count({ where: { gameId: input.gameId } })).toBe(2);
  });

  it('중간 결과 저장 실패 시 게임·결과를 모두 롤백한다', async () => {
    const before = (await get('/shop').expect(200)).body.balance;
    const input = game('rollback');
    input.players[1].userId = 2147483647;
    await expect(settlement.settle(input)).rejects.toThrow();
    expect((await get('/shop').expect(200)).body.balance).toBe(before);
    expect(await prisma.game.count({ where: { id: input.gameId } })).toBe(0);
    expect(await prisma.gameResult.count({ where: { gameId: input.gameId } })).toBe(0);
  });

  it('승수가 많은 사용자가 위에 오르고 대시보드 순위와 일치한다', async () => {
    const response = await get('/ranking').expect(200);
    expect(response.body.me).toMatchObject({ userId: me.id, rank: 1, wins: 2, losses: 1 });
    expect(response.body.items[0]).toEqual(response.body.me);
    expect(response.body.items[1]).toMatchObject({ userId: other.id, rank: 2, wins: 1, losses: 2 });
    expect((await get('/users/me/dashboard')).body.rank).toBe(response.body.me.rank);
  });

  it('승수가 같으면 승률이 높은 사용자가 위에 온다', async () => {
    const rival = await signup(`r${suffix}`, `셋${suffix}`);
    extraAccounts.push(rival);
    const input = game('same-wins');
    input.players[0].userId = other.id;
    input.players[1].userId = rival.id;
    await settlement.settle(input);
    const response = await get('/ranking').expect(200);
    expect(response.body.items.slice(0, 2)).toMatchObject([
      { userId: me.id, rank: 1, wins: 2, losses: 1 },
      { userId: other.id, rank: 2, wins: 2, losses: 2 },
    ]);
  });

  it('승패가 모두 같으면 가입일, ID 순으로 일관되게 정렬한다', async () => {
    const input = game('same-record', 2);
    input.players[1].userId = extraAccounts[0].id;
    await settlement.settle(input);
    const joined = new Date('2026-10-01');
    await prisma.user.update({ where: { id: other.id }, data: { createdAt: joined } });
    let response = await get('/ranking').expect(200);
    expect(response.body.items[0]).toMatchObject({ userId: other.id, wins: 2, losses: 2 });
    expect(response.body.me.rank).toBe(2);
    expect((await get('/users/me/dashboard')).body.rank).toBe(2);
    await prisma.user.update({ where: { id: me.id }, data: { createdAt: joined } });
    response = await get('/ranking').expect(200);
    expect(response.body.items[0]).toMatchObject({ userId: me.id, wins: 2, losses: 2 });
    expect(response.body.me.rank).toBe(1);
  });

  it('페이지를 바꿔도 전체 순위·내 승패를 유지하고 범위 밖 페이지는 빈 목록을 준다', async () => {
    const first = await get('/ranking?page=1&pageSize=1').expect(200);
    const second = await get('/ranking?page=2&pageSize=1').expect(200);
    const third = await get('/ranking?page=3&pageSize=1').expect(200);
    expect(first.body.items[0]).toMatchObject({ userId: me.id, rank: 1 });
    expect(second.body.items[0]).toMatchObject({ userId: other.id, rank: 2 });
    expect(third.body.items[0]).toMatchObject({ userId: extraAccounts[0].id, rank: 3 });
    expect(second.body.me).toEqual(first.body.me);
    const empty = await get('/ranking?page=99&pageSize=1').expect(200);
    expect(empty.body).toMatchObject({ items: [], total: 3, totalPages: 3, me: first.body.me });
  });

  it('중도 이탈도 패배 횟수에 반영한다', async () => {
    const input = game('departed', 2);
    input.players[0].departed = true;
    await settlement.settle(input);
    const response = await get('/ranking').expect(200);
    expect(response.body.me).toMatchObject({ wins: 2, losses: 3, rank: 2 });
    const dashboard = await get('/users/me/dashboard').expect(200);
    expect(dashboard.body.stats).toMatchObject({ wins: 2, losses: 3, departures: 1 });
    expect(dashboard.body.rank).toBe(response.body.me.rank);
  });

  it('카드 스킨을 구매하고 장착하면 프로필에 반영되고 해제할 수 있다', async () => {
    const item = SHOP_ITEMS.find((item) => item.category === 'card')!;
    const account = await prisma.user.findUniqueOrThrow({ where: { id: me.id } });
    await prisma.user.update({ where: { id: me.id }, data: { coins: item.price } });
    try {
      const purchase = await request(app.getHttpServer())
        .post('/api/shop/purchase')
        .auth(auth.accessToken, { type: 'bearer' })
        .send({ itemId: item.id })
        .expect(200);
      expect(purchase.body.owned).toContain(item.id);
      const equipped = await request(app.getHttpServer())
        .post('/api/shop/equip')
        .auth(auth.accessToken, { type: 'bearer' })
        .send({ category: 'card', itemId: item.id })
        .expect(200);
      expect(equipped.body.equipped.card).toBe(item.id);
      expect((await get('/users/me/dashboard').expect(200)).body.cosmetics.card).toBe(item.id);
      await request(app.getHttpServer())
        .post('/api/shop/equip')
        .auth(auth.accessToken, { type: 'bearer' })
        .send({ category: 'card', itemId: null })
        .expect(200);
      expect((await get('/shop').expect(200)).body.equipped.card).toBeUndefined();
    } finally {
      await prisma.user.update({ where: { id: me.id }, data: { coins: account.coins } });
    }
  });

  it('Refresh를 회전하고 이전 토큰의 재사용을 거부한다', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Cookie', cookie)
      .expect(200);
    const nextCookie = response.headers['set-cookie'][0].split(';')[0];
    await request(app.getHttpServer()).post('/api/auth/refresh').set('Cookie', cookie).expect(401);
    auth = response.body;
    cookie = nextCookie;
    expect(response.headers['set-cookie'][0]).toContain('HttpOnly');
  });

  it('현재 비밀번호 오입력 시 전체 변경을 거부한다', async () => {
    const before = (await get('/users/me')).body.nickname;
    const nickname = `또${suffix}`;
    const check = await request(app.getHttpServer())
      .get('/api/auth/nickname')
      .query({ nickname })
      .expect(200);
    await patch({
      currentPassword: 'WrongPassword1',
      newPassword: 'ChangedPassword2',
      nickname,
      nicknameCheckToken: check.body.checkToken,
    })
      .expect(401)
      .expect((res) => expect(res.body.code).toBe('INVALID_CREDENTIALS'));
    expect((await get('/users/me')).body.nickname).toBe(before);
  });

  it('비밀번호를 바꾸면 기존 Access·Refresh가 무효화되고 새 비밀번호로 로그인할 수 있다', async () => {
    const response = await patch({
      currentPassword: password,
      newPassword: 'ChangedPassword2',
    }).expect(200);
    expect(response.body.requiresLogin).toBe(true);
    await get('/users/me').expect(401);
    await request(app.getHttpServer()).post('/api/auth/refresh').set('Cookie', cookie).expect(401);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username, password })
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username, password: 'ChangedPassword2' })
      .expect(200);
  });
});
