import { Allow, IsIn, IsString, Matches } from 'class-validator';
import { ChatEmoji, ROOM_CODE_PATTERN } from '@nlmlio/shared';

export class ChatJoinDto {
  @IsString()
  @Matches(ROOM_CODE_PATTERN)
  code!: string;
}

export class ChatSendDto {
  @Allow()
  message!: unknown;
}

export class EmojiSendDto {
  @IsIn(Object.keys(ChatEmoji))
  emoji!: keyof typeof ChatEmoji;
}
