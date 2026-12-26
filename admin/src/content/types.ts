/** A level's content, as the server stores it (server/src/validators/contentSchemas.ts). Blocks in reading order. */
export type QuestionKind = 'choice' | 'multi' | 'truefalse' | 'short' | 'written';
export type Question =
  | { kind: 'choice'; prompt: string; explanation: string; marks: number; options: string[]; correct: number[] }
  | { kind: 'multi'; prompt: string; explanation: string; marks: number; options: string[]; correct: number[] }
  | { kind: 'truefalse'; prompt: string; explanation: string; marks: number; correct: boolean }
  | { kind: 'short'; prompt: string; explanation: string; marks: number; accepted: string[] }
  | { kind: 'written'; prompt: string; explanation: string; marks: number; model: string };

export type Block =
  | { id: string; type: 'heading'; level: 1 | 2 | 3; text: string }
  | { id: string; type: 'text'; text: string }
  | { id: string; type: 'note'; tone: 'tip' | 'remember' | 'warning'; text: string }
  | { id: string; type: 'example'; title: string; text: string }
  | { id: string; type: 'formula'; text: string; caption: string }
  | { id: string; type: 'image'; mediaId?: string; url?: string; alt: string; caption: string }
  | { id: string; type: 'video'; mediaId?: string; url?: string; caption: string }
  | { id: string; type: 'file'; mediaId?: string; label: string }
  | { id: string; type: 'question'; question: Question };

export type BlockType = Block['type'];
export type LevelDoc = { blocks: Block[] };

/** A short id for a new block, unique within a level. */
export const newId = () => `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
