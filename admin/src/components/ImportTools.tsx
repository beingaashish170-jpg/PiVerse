import { useRef, useState } from 'react';
import { base } from '../api';
import { download, readSpreadsheet } from '../content/files';
import { takeRows, type Incoming, type Kind } from '../content/take';
import { cellsToRows, docToRows, TEMPLATE_ROWS, toCsv } from '../content/template';
import type { Block } from '../content/types';
import type { Notice } from '../useDraft';
import { Icon } from './Icon';

/** Spreadsheet in and out, for a level's questions or a chapter's concepts. */
export function ImportTools(p: { kind: Kind; name: string; blocks: Block[]; canEdit: boolean; incoming: Incoming | null; onIncoming: (x: Incoming | null) => void; onChange: (blocks: Block[]) => void; onNotice: (n: Notice | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const what = (n: number) => `${n} ${p.kind === 'questions' ? (n === 1 ? 'question' : 'questions') : (n === 1 ? 'block' : 'blocks')}`;

  async function importFile(file: File) {
    p.onNotice(null);
    setReading(true);
    try {
      const { rows, firstRow, problem } = cellsToRows(await readSpreadsheet(file));
      const r = takeRows(rows, p.kind, firstRow);
      if (problem) p.onNotice({ kind: 'bad', text: problem });
      else if (r.blocks.length === 0) p.onNotice({ kind: 'bad', text: `That file has no ${p.kind} in it.`, list: r.problems });
      else if (p.blocks.length === 0) { p.onChange(r.blocks); p.onNotice({ kind: 'good', text: `${what(r.blocks.length)} imported. Check them, then save.`, list: r.problems }); }
      else p.onIncoming(r);
    } catch (e) {
      p.onNotice({ kind: 'bad', text: e instanceof Error ? e.message : 'That file couldn’t be read.' });
    }
    setReading(false);
  }
  const apply = (how: 'replace' | 'append') => {
    if (!p.incoming) return;
    p.onChange(how === 'replace' ? p.incoming.blocks : [...p.blocks, ...p.incoming.blocks]);
    p.onNotice({ kind: 'good', text: `${what(p.incoming.blocks.length)} ${how === 'replace' ? 'now make up this page' : 'added at the end'}. Check them, then save.`, list: p.incoming.problems });
    p.onIncoming(null);
  };

  return (
    <>
      <div className="editor-tools">
        <span className="quiet">{what(p.blocks.length)}</span>
        <div className="row-actions">
          {p.canEdit && (
            <>
              <input ref={input} type="file" hidden accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void importFile(file); }} />
              <button type="button" className="btn ghost small" disabled={reading} onClick={() => input.current?.click()}><Icon name="up" size={16} />{reading ? 'Reading…' : 'Import a spreadsheet'}</button>
            </>
          )}
          <button type="button" className="btn ghost small" disabled={p.blocks.length === 0} onClick={() => download(`${p.name}.csv`, toCsv(docToRows({ blocks: p.blocks }, base)))}><Icon name="down" size={16} />Download as spreadsheet</button>
          <button type="button" className="btn ghost small" onClick={() => download('PiVerse template.csv', toCsv(TEMPLATE_ROWS))}>Blank template</button>
        </div>
      </div>
      {p.incoming && (
        <div className="notice good" role="status">
          The file has {what(p.incoming.blocks.length)}. There {p.blocks.length === 1 ? 'is' : 'are'} already {what(p.blocks.length)} here.
          <div className="row-actions" style={{ marginTop: 10 }}>
            <button type="button" className="btn small" onClick={() => apply('append')}>Add them at the end</button>
            <button type="button" className="btn danger small" onClick={() => apply('replace')}>Replace what’s here</button>
            <button type="button" className="btn ghost small" onClick={() => p.onIncoming(null)}>Cancel</button>
          </div>
        </div>
      )}
    </>
  );
}

export function NoticeBox({ notice }: { notice: Notice | null }) {
  if (!notice) return null;
  return (
    <div className={`notice ${notice.kind}`} role={notice.kind === 'bad' ? 'alert' : 'status'}>
      {notice.text}
      {notice.list && notice.list.length > 0 && <><p className="notice-sub">Skipped:</p><ul>{notice.list.map((p) => <li key={p}>{p}</li>)}</ul></>}
    </div>
  );
}
