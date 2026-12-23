import { Fragment } from 'react';

/**
 * A line whose words rise out of a mask one after another when the stop turns on.
 * Gaps shrink (√i), so the line lands as one wave rather than a queue. Delays are in ms from `start`.
 */
export default function Words({ text, start = 0 }: { text: string; start?: number }) {
  return (
    <>
      {text.split(' ').map((w, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          <span className="wd"><span style={{ '--d': `${start + Math.round(130 * Math.sqrt(i))}ms` } as React.CSSProperties}>{w}</span></span>
        </Fragment>
      ))}
    </>
  );
}
