import type { SkinId } from '@nlmlio/shared';
import reactor from './bell-reactor.svg';
import dragon from './bell-dragon.svg';

export const THEMED_BELL_IMAGES: Readonly<Record<SkinId<'bell'>, string>> = {
  'bell-aurora': reactor,
  'bell-sunset': dragon,
};
