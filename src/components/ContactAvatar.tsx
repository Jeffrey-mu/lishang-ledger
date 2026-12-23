import { avatarTone, firstChar } from '../lib/format';

interface ContactAvatarProps {
  name: string;
  seed?: string | number;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export function ContactAvatar({ name, seed = '', size = 'md' }: ContactAvatarProps) {
  const tone = avatarTone(`${name}${seed}`);
  return (
    <span className={`avatar avatar--${size} avatar--tone-${tone}`} aria-hidden="true">
      {firstChar(name)}
    </span>
  );
}
