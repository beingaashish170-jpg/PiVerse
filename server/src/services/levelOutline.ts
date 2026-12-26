import type { NodeRow } from '../repositories/curriculumRepository.js';

export type OutlineLevel = { id: string; code: string; title: string; final: boolean };
export type OutlineChapter = { id: string; code: string; title: string; titleNe: string; levels: OutlineLevel[] };
export type OutlineUnit = { id: string; title: string; titleNe: string; chapters: OutlineChapter[] };

/**
 * A subject as students climb it: every live chapter is a camp, numbered 1, 2, 3 across units; inside it each live topic
 * is a level (1.1, 1.2...) and the chapter's own final level comes last. Retired items, and anything under them, are left out.
 */
export function outline(nodes: NodeRow[]): OutlineUnit[] {
  const kids = new Map<string | null, NodeRow[]>();
  for (const n of nodes) if (!n.retired_at) kids.set(n.parent_id, [...(kids.get(n.parent_id) ?? []), n]);
  const ordered = (id: string | null, kind: string) => (kids.get(id) ?? []).filter((n) => n.kind === kind).sort((a, b) => a.position - b.position);
  let camp = 0;
  return ordered(null, 'unit').map((u) => ({
    id: u.id, title: u.title, titleNe: u.title_ne,
    chapters: ordered(u.id, 'chapter').map((c) => {
      const code = String(++camp);
      const topics = ordered(c.id, 'topic');
      return {
        id: c.id, code, title: c.title, titleNe: c.title_ne,
        levels: [
          ...topics.map((t, i) => ({ id: t.id, code: `${code}.${i + 1}`, title: t.title, final: false })),
          { id: c.id, code: `${code}.${topics.length + 1}`, title: 'Final level', final: true },
        ],
      };
    }),
  }));
}

/** Finds a level (a topic, or a chapter's final level) and its chapter in an outline. */
export function findLevel(units: OutlineUnit[], nodeId: string, final: boolean) {
  for (const u of units) for (const c of u.chapters) {
    const level = c.levels.find((l) => l.id === nodeId && l.final === final);
    if (level) return { unit: u, chapter: c, level };
  }
  return null;
}
