import { THEMED_BELL_IMAGES } from '../assets/game/themed-bell-images';
import { skinEntry } from './skin-props';
import '../styles/themed-bell.css';

export function ThemedBell({ skin, className }: { skin: string; className?: string }) {
  const image = skinEntry(THEMED_BELL_IMAGES, skin);
  if (!image) return null;
  return <img className={`themed-bell${className ? ` ${className}` : ''}`} src={image} alt="" />;
}
