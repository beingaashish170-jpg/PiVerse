import { useEffect } from 'react';
import { BLOCK_NAMES, blankBlock } from '../content/blocks';
import type { Block } from '../content/types';
import { BlockEditor } from './BlockEditor';
import { Icon } from './Icon';

/** Blocks in order, with the buttons that add more. `add` lists what may be added here; `errorAt` marks the block the server refused. */
export function BlockList(p: { blocks: Block[]; add: Block['type'][]; canEdit: boolean; errorAt: number; error?: string; onChange: (blocks: Block[]) => void }) {
  const { blocks, errorAt } = p;
  const errorId = blocks[errorAt]?.id;
  useEffect(() => {
    if (p.error && errorId) document.getElementById(`blk-${errorId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [p.error, errorId]);

  const move = (i: number, d: -1 | 1) => {
    const next = [...blocks];
    const [b] = next.splice(i, 1);
    if (b) next.splice(i + d, 0, b);
    p.onChange(next);
  };
  const add = (type: Block['type']) => {
    const b = blankBlock(type);
    p.onChange([...blocks, b]);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`#blk-${b.id} input, #blk-${b.id} textarea, #blk-${b.id} select`)?.focus());
  };
  return (
    <>
      {blocks.map((b, i) => (
        <BlockEditor key={b.id} block={b} index={i} count={blocks.length} readOnly={!p.canEdit} error={i === errorAt ? p.error : undefined}
          onChange={(nb) => p.onChange(blocks.map((x, k) => (k === i ? nb : x)))} onMove={(d) => move(i, d)} onRemove={() => p.onChange(blocks.filter((_, k) => k !== i))} />
      ))}
      {p.canEdit && (
        <div className="palette" role="group" aria-label="Add a block">
          <span className="quiet">Add</span>
          {p.add.map((t) => <button key={t} type="button" className="btn ghost small" onClick={() => add(t)}><Icon name="plus" size={16} />{BLOCK_NAMES[t]}</button>)}
        </div>
      )}
    </>
  );
}
