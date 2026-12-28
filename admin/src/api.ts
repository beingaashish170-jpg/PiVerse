import type { Block, LevelDoc, LevelSettings, ReadingDoc, TechniquesDoc } from './content/types';

/** The PIVERSE API. Set VITE_API_URL in admin/.env.local for anything but local development (see .env.example). */
export const base = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:4000' : '')).replace(/\/$/, '');
if (!base) console.error('VITE_API_URL is not set: the admin panel cannot reach the PIVERSE server.');

export type Role = 'admin' | 'editor' | 'reviewer';
export type Staff = { id: string; email: string; name: string; role: Role; active: boolean; lastLoginAt: string | null; createdAt: string };
export type Invite = { id: string; email: string; role: Role; invitedBy: string | null; expiresAt: string; expired: boolean };

export type NodeKind = 'unit' | 'chapter' | 'topic' | 'concept' | 'problem_type';
export type Grade = { id: string; level: number; name: string; note: string; retired: boolean };
export type SubjectFields = { name: string; nameNe: string; kind: 'compulsory' | 'optional'; code: string; choiceGroup: string; marks: string; note: string; appKey: string };
export type Subject = SubjectFields & { id: string; gradeId: string; position: number; retired: boolean };
export type SubjectSummary = Subject & { counts: Record<NodeKind, number> };
export type CurriculumNode = { id: string; parentId: string | null; kind: NodeKind; title: string; titleNe: string; marks: string; position: number; retired: boolean };
export type NodeFields = { title: string; titleNe: string; marks: string };
export type LevelState = 'empty' | 'draft' | 'changed' | 'published';
export type LevelInfo = {
  nodeId: string; code: string; title: string; final: boolean;
  chapter: { id: string; code: string; title: string };
  subject: { id: string; name: string; grade: string };
  settings: LevelSettings; draft: LevelDoc; published: LevelDoc | null; changed: boolean;
  draftAt: string | null; draftBy: string | null; publishedAt: string | null; publishedBy: string | null;
  levels: { id: string; code: string; title: string; final: boolean; state: LevelState }[];
};
/** A chapter's Training Centre: its videos, and where its Concepts and Techniques stand. */
export type Session = 'concepts' | 'techniques';
export type VideoFields = { title: string; description: string; mediaId: string | null; url: string | null; duration: number | null };
export type Video = VideoFields & { id: string; draftAt: string; archived: boolean; state: 'draft' | 'changed' | 'published' };
export type TrainingSettings = { description: string; anyOrder: boolean };
export type Training = {
  chapter: { id: string; code: string; title: string }; subject: { id: string; name: string; grade: string };
  settings: TrainingSettings; videos: Video[]; concepts: { state: LevelState; blocks: number }; techniques: { state: LevelState; count: number };
  reviews: { id: string; from: string; note: string; block: Block }[];
};
export type ReadingInfo<D> = {
  session: Session; chapter: Training['chapter']; subject: Training['subject']; draft: D; published: D | null; changed: boolean;
  draftAt: string | null; draftBy: string | null; publishedAt: string | null; publishedBy: string | null;
};
export type DocOf = { concepts: ReadingDoc; techniques: TechniquesDoc };
export type Media = { id: string; kind: 'image' | 'video' | 'file'; filename: string; mime: string; size: number; url: string };

/** Error codes the server sends (server/src/utils/errors.ts). */
export type ErrorCode =
  | 'email_taken' | 'invalid_credentials' | 'validation' | 'unauthorized' | 'rate_limited' | 'csrf'
  | 'not_found' | 'forbidden' | 'account_disabled' | 'invalid_invite' | 'conflict' | 'server' | 'network';

export class ApiError extends Error {
  code: ErrorCode;
  field?: string;
  constructor(code: ErrorCode, message: string, field?: string) {
    super(message);
    this.code = code;
    this.field = field;
  }
}

let csrf: Promise<string> | null = null;
const csrfToken = () =>
  (csrf ??= fetch(`${base}/admin/auth/csrf`, { credentials: 'include' })
    .then((r) => r.json() as Promise<{ csrfToken: string }>)
    .then((b) => b.csrfToken)
    .catch((err: unknown) => {
      csrf = null;
      throw err;
    }));

async function send<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');
  if (init.method && init.method !== 'GET') headers.set('X-CSRF-Token', await csrfToken());
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, { ...init, headers, credentials: 'include' });
  } catch {
    throw new ApiError('network', 'Can’t reach PiVerse. Check your connection and try again.');
  }
  if (res.status === 204) return undefined as T;
  const body = (await res.json().catch(() => ({}))) as { code?: ErrorCode; message?: string; field?: string };
  if (!res.ok) {
    if (body.code === 'csrf') csrf = null; // a stale token: the next call fetches a fresh one
    throw new ApiError(body.code ?? 'server', body.message ?? 'Something went wrong on our side. Please try again.', body.field);
  }
  return body as T;
}

let refreshing: Promise<unknown> | null = null;
let sessionEnded = () => {};
/** The session provider registers here, so an ended session (account turned off, sign-in expired) signs the screen out. */
export const whenSessionEnds = (fn: () => void) => { sessionEnded = fn; };

/**
 * Calls the API as the signed-in staff member. An expired access cookie is renewed once, quietly, and the call
 * repeated; if that fails too, the session really has ended and the caller sees 'unauthorized'.
 */
async function call<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    return await send<T>(path, init);
  } catch (err) {
    if (!(err instanceof ApiError) || err.code !== 'unauthorized') throw err;
    try {
      refreshing ??= send('/admin/auth/refresh', { method: 'POST' }).finally(() => { refreshing = null; });
      await refreshing;
      return await send<T>(path, init);
    } catch (again) {
      if (again instanceof ApiError && again.code === 'unauthorized') sessionEnded();
      throw again;
    }
  }
}

const put = (body: unknown): RequestInit => ({ method: 'PUT', body: JSON.stringify(body) });
const id = encodeURIComponent;
const post = (body?: unknown): RequestInit => ({ method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });

export const api = {
  login: (email: string, password: string) => send<{ staff: Staff }>('/admin/auth/login', post({ email, password })),
  logout: () => send<void>('/admin/auth/logout', post()),
  me: () => call<{ staff: Staff }>('/admin/auth/me'),
  checkInvite: (token: string) => send<{ email: string; role: Role; invitedBy: string | null }>('/admin/auth/invite/check', post({ token })),
  acceptInvite: (token: string, name: string, password: string) => send<{ staff: Staff }>('/admin/auth/invite/accept', post({ token, name, password })),
  team: () => call<{ members: Staff[]; invites: Invite[] }>('/admin/team'),
  invite: (email: string, role: Role) => call<{ id: string; link: string; emailed: boolean }>('/admin/team/invites', post({ email, role })),
  revokeInvite: (id: string) => call<void>(`/admin/team/invites/${encodeURIComponent(id)}/revoke`, post()),
  changeMember: (id: string, change: { role?: Role; active?: boolean }) =>
    call<{ member: Staff }>(`/admin/team/members/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(change) }),

  curriculum: () => call<{ grades: (Grade & { subjects: SubjectSummary[] })[] }>('/admin/curriculum'),
  createGrade: (g: { level: number; name: string; note: string }) => call<{ grade: Grade }>('/admin/curriculum/grades', post(g)),
  updateGrade: (gid: string, g: Partial<Pick<Grade, 'name' | 'note' | 'retired'>>) => call<{ grade: Grade }>(`/admin/curriculum/grades/${id(gid)}`, put(g)),
  createSubject: (gradeId: string, s: SubjectFields) => call<{ subject: Subject }>('/admin/curriculum/subjects', post({ gradeId, ...s })),
  updateSubject: (sid: string, s: Partial<SubjectFields> & { retired?: boolean }) => call<{ subject: Subject }>(`/admin/curriculum/subjects/${id(sid)}`, put(s)),
  moveSubject: (sid: string, direction: 'up' | 'down') => call<object>(`/admin/curriculum/subjects/${id(sid)}/move`, post({ direction })),
  subject: (sid: string) => call<{ grade: Grade; subject: Subject; nodes: CurriculumNode[] }>(`/admin/curriculum/subjects/${id(sid)}`),
  createNode: (sid: string, n: NodeFields & { parentId: string | null; kind: NodeKind }) =>
    call<{ node: CurriculumNode }>(`/admin/curriculum/subjects/${id(sid)}/nodes`, post(n)),
  updateNode: (nid: string, n: Partial<NodeFields> & { retired?: boolean }) => call<{ node: CurriculumNode }>(`/admin/curriculum/nodes/${id(nid)}`, put(n)),
  moveNode: (nid: string, direction: 'up' | 'down') => call<object>(`/admin/curriculum/nodes/${id(nid)}/move`, post({ direction })),

  level: (nid: string) => call<LevelInfo>(`/admin/content/${id(nid)}`),
  // draftAt: the draft this page loaded, so the server refuses to save or publish over someone else's newer one
  saveDraft: (nid: string, doc: LevelDoc, draftAt: string | null) => call<LevelInfo>(`/admin/content/${id(nid)}`, put({ doc, draftAt })),
  publish: (nid: string, draftAt: string | null) => call<LevelInfo>(`/admin/content/${id(nid)}/publish`, post({ draftAt })),

  training: (cid: string) => call<Training>(`/admin/training/${id(cid)}`),
  saveTrainingSettings: (cid: string, s: TrainingSettings) => call<Training>(`/admin/training/${id(cid)}/settings`, put(s)),
  reading: <S extends Session>(cid: string, s: S) => call<ReadingInfo<DocOf[S]>>(`/admin/training/${id(cid)}/${s}`),
  saveReading: <S extends Session>(cid: string, s: S, doc: DocOf[S], draftAt: string | null) => call<ReadingInfo<DocOf[S]>>(`/admin/training/${id(cid)}/${s}`, put({ doc, draftAt })),
  publishReading: <S extends Session>(cid: string, s: S, published: boolean, draftAt: string | null) =>
    call<ReadingInfo<DocOf[S]>>(`/admin/training/${id(cid)}/${s}/publish`, post({ published, draftAt })),
  addVideo: (cid: string, v: VideoFields) => call<Training>(`/admin/training/${id(cid)}/videos`, post(v)),
  publishVideoOrder: (cid: string) => call<Training>(`/admin/training/${id(cid)}/videos/order`, post()),
  updateVideo: (vid: string, v: VideoFields) => call<Training>(`/admin/videos/${id(vid)}`, put(v)),
  moveVideo: (vid: string, direction: 'up' | 'down') => call<Training>(`/admin/videos/${id(vid)}/move`, post({ direction })),
  publishVideo: (vid: string, published: boolean, draftAt: string) => call<Training>(`/admin/videos/${id(vid)}/publish`, post({ published, draftAt })),
  archiveVideo: (vid: string, archived: boolean) => call<Training>(`/admin/videos/${id(vid)}/archive`, post({ archived })),
  settleReview: (rid: string, decision: 'keep' | 'technique') => call<Training>(`/admin/reviews/${id(rid)}`, post({ decision })),
  /** Uploads a file straight from the browser, reporting progress (0 to 1) as it goes. */
  upload: async (file: File, onProgress: (share: number) => void): Promise<Media> => {
    try {
      return await uploadOnce(file, onProgress);
    } catch (err) {
      if (!(err instanceof ApiError) || err.code !== 'unauthorized') throw err;
      refreshing ??= send('/admin/auth/refresh', { method: 'POST' }).finally(() => { refreshing = null; });
      await refreshing.catch(() => { sessionEnded(); throw err; });
      return uploadOnce(file, onProgress);
    }
  },
};

/** fetch can't report upload progress, so files go up with XMLHttpRequest: the raw file as the body, its name in the address. */
async function uploadOnce(file: File, onProgress: (share: number) => void): Promise<Media> {
  const token = await csrfToken();
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', `${base}/admin/media?name=${encodeURIComponent(file.name)}`);
    x.withCredentials = true;
    x.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    x.setRequestHeader('X-CSRF-Token', token);
    x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    x.onerror = () => reject(new ApiError('network', 'The upload stopped. Check your connection and try again.'));
    x.onload = () => {
      let body: { media?: Media; code?: ErrorCode; message?: string } = {};
      try { body = JSON.parse(x.responseText) as typeof body; } catch { /* not JSON: a proxy error page */ }
      if (x.status === 201 && body.media) resolve(body.media);
      else {
        if (body.code === 'csrf') csrf = null;
        reject(new ApiError(body.code ?? (x.status === 413 ? 'validation' : 'server'), body.message ?? (x.status === 413 ? 'That file is too big.' : 'The upload didn’t work. Please try again.')));
      }
    };
    x.send(file);
  });
}

/** The student app, which shows the live preview of a level (VITE_STUDENT_URL; the local student app in development). */
export const studentUrl = (import.meta.env.VITE_STUDENT_URL || (import.meta.env.DEV ? 'http://localhost:5173' : '')).replace(/\/$/, '');
/** Where an uploaded file can be loaded from. */
export const mediaUrl = (mediaId: string) => `${base}/media/${mediaId}`;

/** The student app's subjects (client/src/data/curriculum.ts): what students pick at sign-up. A subject links to one. */
export const STUDENT_SUBJECTS: Record<string, string> = {
  nepali: 'Nepali', english: 'English', maths: 'Mathematics', science: 'Science and Technology', social: 'Social Studies',
  socialHv: 'Social Studies and Human Values Education', hpca: 'Health, Physical and Creative Arts', optMaths: 'Optional Mathematics',
  computer: 'Computer Science', accounts: 'Office Management and Accountancy', economics: 'Economics', physics: 'Physics',
  chemistry: 'Chemistry', biology: 'Biology', business: 'Business Studies', accountancy: 'Accountancy',
};

/** How each kind of outline item is named in the panel, singular and plural. */
export const KINDS: Record<NodeKind, { one: string; many: string }> = {
  unit: { one: 'Unit', many: 'units' },
  chapter: { one: 'Chapter', many: 'chapters' },
  topic: { one: 'Topic', many: 'topics' },
  concept: { one: 'Concept', many: 'concepts' },
  problem_type: { one: 'Problem type', many: 'problem types' },
};
/** What may be added directly under each kind (null: the top of a subject). Mirrors server/src/services/curriculumService.ts. */
export const CHILD_KINDS: Record<NodeKind | 'top', NodeKind[]> = {
  top: ['unit'], unit: ['chapter'], chapter: ['topic', 'problem_type'], topic: ['concept'], concept: [], problem_type: [],
};
/** "3 chapters", "1 chapter". */
export const count = (n: number, kind: NodeKind) => `${n} ${n === 1 ? KINDS[kind].one.toLowerCase() : KINDS[kind].many}`;

/** How each role is described everywhere in the panel. */
export const ROLES: Record<Role, { label: string; does: string }> = {
  admin: { label: 'Admin', does: 'Runs the panel: the curriculum, every piece of content and the team.' },
  editor: { label: 'Editor', does: 'Adds and edits content: chapters, notes, videos and questions.' },
  reviewer: { label: 'Reviewer', does: 'Checks content before students see it, and publishes it.' },
};

/** "an admin", "a reviewer": the role in a sentence. */
export const roleInSentence = (r: Role) => `${/^[aeiou]/.test(r) ? 'an' : 'a'} ${ROLES[r].label.toLowerCase()}`;
