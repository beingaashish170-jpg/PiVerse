import type { ReactNode } from 'react';

/** A page's content in the 3D valley: a paper sheet that slides up over the scene as the student scrolls. `peek` is how much of the scene shows first. */
export default function Sheet({ peek = '46svh', side = false, className = '', children }: { peek?: string; /** beside the scene on wide screens, not below it */ side?: boolean; className?: string; children: ReactNode }) {
  return <div className={`sheet-room${side ? ' is-side' : ''}`} style={{ ['--peek' as string]: peek }}><div className={`sheet ${className}`}>{children}</div></div>;
}
