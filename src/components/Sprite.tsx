import { useMemo } from 'react';
import { spriteImage, spriteUrl, type SpriteName } from '../game/sprites.ts';

interface Props {
  name: SpriteName;
  /** Pixels on screen per art pixel. */
  scale?: number;
  className?: string;
  alt?: string;
}

/** One of the game's pixel-art sprites as a crisp image. */
export function Sprite({ name, scale = 3, className = '', alt = '' }: Props) {
  const { url, w, h } = useMemo(() => {
    const img = spriteImage(name);
    return { url: spriteUrl(name, 4), w: img.width, h: img.height };
  }, [name]);
  return <img className={`pixel ${className}`} src={url} width={w * scale} height={h * scale} alt={alt} aria-hidden={alt ? undefined : true} draggable={false} />;
}
