import { skinProps } from './skin-props';
import '../styles/cosmetic-appearance.css';

export function CosmeticName({ name, skin }: { name: string; skin?: string }) {
  return skin ? (
    <span className="cosmetic-name" {...skinProps(skin)}>
      {name}
    </span>
  ) : (
    <>{name}</>
  );
}
