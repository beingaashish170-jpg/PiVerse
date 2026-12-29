import { useState } from 'react';
import { apiBase } from '../../features/auth/client';
import type { Climber } from '../../features/learning/leaderboard';

const COATS = ['#17205A', '#3D4BA0', '#8E2A1E', '#2B6B45', '#7A4A12', '#6B3F7D'];

/** A climber's photo, or their first letter on a coloured disc. The name is always written beside it. */
export default function Face({ who, src }: { who: Pick<Climber, 'id' | 'name' | 'photo'>; src?: string | null }) {
  const [broken, setBroken] = useState(false);
  const photo = src ?? (who.photo ? `${apiBase}/learn/leaderboard/photos/${who.id}` : null);
  return (
    <span className="ldr-face" aria-hidden="true" style={{ background: COATS[parseInt(who.id.slice(0, 6), 16) % COATS.length] }}>
      {photo && !broken ? <img src={photo} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} /> : [...who.name.trim()][0]?.toUpperCase() ?? '?'}
    </span>
  );
}
