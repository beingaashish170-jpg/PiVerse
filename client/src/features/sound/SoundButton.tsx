import Icon from '../../components/app/Icon';
import { sound, useSound } from './sound';

/** Music on or off, wherever one is. Effects and volumes are in the office. */
export default function SoundButton({ className = '' }: { className?: string }) {
  const { music } = useSound();
  return <button type="button" className={`snd ${className}`} aria-pressed={music} aria-label="Music" title={music ? 'Turn the music off' : 'Turn the music on'} onClick={() => sound.set({ music: !music })}><Icon name={music ? 'sound' : 'mute'} size={20} /></button>;
}
