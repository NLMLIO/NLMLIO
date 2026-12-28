import { Inject, Injectable } from '@nestjs/common';
import { ErrorCode } from '@nlmlio/shared';
import Redis from 'ioredis';
import { appError } from '../../common/app-error';
import { REDIS } from '../../infra/redis/redis.module';

/** 채팅은 이 시간 안에 이만큼까지 보낼 수 있다(FUNC-004-01) */
const TEXT_WINDOW_SECONDS = 3;
const TEXT_MAX_PER_WINDOW = 5;
/** 이모티콘을 다시 보낼 수 있을 때까지의 시간(FUNC-004-02) */
const EMOJI_COOLDOWN_SECONDS = 2;

const INCREMENT_WITH_TTL = `local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return n`;

@Injectable()
export class ChatLimiter {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  async text(userId: number): Promise<void> {
    const count = await this.redis.eval(
      INCREMENT_WITH_TTL,
      1,
      `chat-limit:${userId}`,
      TEXT_WINDOW_SECONDS,
    );
    if (Number(count) > TEXT_MAX_PER_WINDOW) throw appError(ErrorCode.RATE_LIMITED);
  }

  async emoji(userId: number): Promise<void> {
    const accepted = await this.redis.set(
      `emoji:cd:${userId}`,
      '1',
      'EX',
      EMOJI_COOLDOWN_SECONDS,
      'NX',
    );
    if (accepted !== 'OK') throw appError(ErrorCode.RATE_LIMITED);
  }
}
