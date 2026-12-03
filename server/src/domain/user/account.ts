export interface UserAccount {
  id: number;
  username: string;
  nickname: string;
  passwordHash: string;
  authVersion: number;
  equipped?: unknown;
  createdAt: Date;
}

export interface CreateAccountInput {
  username: string;
  nickname: string;
  passwordHash: string;
}

export interface ChangeAccountInput {
  nickname?: string;
  passwordHash?: string;
}
