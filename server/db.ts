import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { DEF, DEF_TEAM } from '../shared/logic';
import { buildSample } from '../shared/sample';
import { starterPipeline } from '../shared/accounts';
import { buildConversations } from '../shared/sampleConversations';
import type { AccountState, Conversation, Deal, Member, Settings, Task } from '../shared/types';

export const DB_PATH = path.resolve(process.cwd(), process.env.DB_PATH || 'data/deal-desk.db');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS deals (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS team_members (id TEXT PRIMARY KEY, data TEXT NOT NULL, position INTEGER NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS conversations (id TEXT PRIMARY KEY, account_id TEXT NOT NULL, deal_id TEXT, kind TEXT NOT NULL, last_at TEXT NOT NULL, data TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS conversations_deal ON conversations (deal_id, last_at);
CREATE TABLE IF NOT EXISTS account_state (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS google_accounts (member_id TEXT PRIMARY KEY, email TEXT, tokens TEXT NOT NULL, connected_at TEXT NOT NULL, last_sync_at TEXT, last_error TEXT);
`);

const stamp = () => new Date().toISOString();

/* deals */
export const deals = {
  all: (): Deal[] => db.prepare('SELECT data FROM deals ORDER BY updated_at DESC').all().map((r: any) => JSON.parse(r.data)),
  get: (id: string): Deal | undefined => { const r: any = db.prepare('SELECT data FROM deals WHERE id = ?').get(id); return r ? JSON.parse(r.data) : undefined; },
  put: (d: Deal) => { db.prepare('INSERT INTO deals (id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at').run(d.id, JSON.stringify(d), d.updatedAt || stamp()); return d; },
  del: (id: string) => db.prepare('DELETE FROM deals WHERE id = ?').run(id).changes > 0,
};

/* tasks */
export const tasks = {
  all: (): Task[] => db.prepare('SELECT data FROM tasks ORDER BY updated_at').all().map((r: any) => JSON.parse(r.data)),
  get: (id: string): Task | undefined => { const r: any = db.prepare('SELECT data FROM tasks WHERE id = ?').get(id); return r ? JSON.parse(r.data) : undefined; },
  put: (t: Task) => { db.prepare('INSERT INTO tasks (id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at').run(t.id, JSON.stringify(t), stamp()); return t; },
  del: (id: string) => db.prepare('DELETE FROM tasks WHERE id = ?').run(id).changes > 0,
};

/* team */
export const team = {
  all: (): Member[] => db.prepare('SELECT data FROM team_members ORDER BY position').all().map((r: any) => JSON.parse(r.data)),
  get: (id: string): Member | undefined => { const r: any = db.prepare('SELECT data FROM team_members WHERE id = ?').get(id); return r ? JSON.parse(r.data) : undefined; },
  put: (m: Member) => {
    const pos: any = db.prepare('SELECT position FROM team_members WHERE id = ?').get(m.id);
    const p = pos ? pos.position : ((db.prepare('SELECT MAX(position) m FROM team_members').get() as any).m ?? -1) + 1;
    db.prepare('INSERT INTO team_members (id, data, position, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at').run(m.id, JSON.stringify(m), p, stamp());
    return m;
  },
};

/* conversations recorded from team members' Google accounts, or logged by hand */
export const conversations = {
  all: (f: { dealId?: string; accountId?: string; kind?: string } = {}): Conversation[] => {
    const w: string[] = [], a: string[] = [];
    if (f.dealId) { w.push('deal_id = ?'); a.push(f.dealId); }
    if (f.kind) { w.push('kind = ?'); a.push(f.kind); }
    const rows: Conversation[] = db.prepare(`SELECT data FROM conversations ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY last_at DESC`).all(...a).map((r: any) => JSON.parse(r.data));
    return f.accountId ? rows.filter(c => c.accountId === f.accountId || (c.alsoIn || []).includes(f.accountId!)) : rows;
  },
  get: (id: string): Conversation | undefined => { const r: any = db.prepare('SELECT data FROM conversations WHERE id = ?').get(id); return r ? JSON.parse(r.data) : undefined; },
  put: (c: Conversation) => {
    const v = { ...c, updatedAt: new Date().toISOString() };
    db.prepare('INSERT INTO conversations (id, account_id, deal_id, kind, last_at, data) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET account_id = excluded.account_id, deal_id = excluded.deal_id, kind = excluded.kind, last_at = excluded.last_at, data = excluded.data')
      .run(v.id, v.accountId, v.dealId || null, v.kind, v.lastAt, JSON.stringify(v));
    return v;
  },
  del: (id: string) => db.prepare('DELETE FROM conversations WHERE id = ?').run(id).changes > 0,
  countBy: (): Record<string, number> => {
    const out: Record<string, number> = {};
    for (const c of conversations.all()) for (const id of new Set([c.accountId, ...(c.alsoIn || [])])) out[id] = (out[id] || 0) + 1;
    return out;
  },
};

/* team-editable state of TrueFan accounts (owner, sentiment, renewal, logged campaigns) */
export const accountState = {
  all: (): AccountState[] => db.prepare('SELECT data FROM account_state').all().map((r: any) => JSON.parse(r.data)),
  get: (id: string): AccountState | undefined => { const r: any = db.prepare('SELECT data FROM account_state WHERE id = ?').get(id); return r ? JSON.parse(r.data) : undefined; },
  put: (a: AccountState) => { const v = { ...a, updatedAt: stamp() }; db.prepare('INSERT INTO account_state (id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at').run(v.id, JSON.stringify(v), v.updatedAt); return v; },
};

/* fictional demo pipeline: kept out of the default data, loaded only from Setup */
export const SAMPLE_IDS = new Set(buildSample(new Date()).map(d => d.id));
export function loadDemo() {
  const have = new Set(deals.all().map(d => d.id));
  const add = buildSample(new Date()).filter(d => !have.has(d.id));
  add.forEach(d => deals.put({ ...d, updatedAt: stamp() }));
  seedConversations();
  return add.length;
}
export function removeDemo() {
  let n = 0;
  db.transaction(() => {
    for (const d of deals.all()) if (SAMPLE_IDS.has(d.id) && /^TF-/.test(d.code || '')) { deals.del(d.id); n++; }
    for (const c of conversations.all()) if (c.source === 'sample') conversations.del(c.id);
    for (const t of tasks.all()) if (t.dealId && SAMPLE_IDS.has(t.dealId) && !deals.get(t.dealId)) tasks.del(t.id);
  })();
  return n;
}

/* settings: key/value JSON. "assumptions" holds the deal-sizing settings. */
export const settings = {
  get<T>(key: string): T | undefined { const r: any = db.prepare('SELECT value FROM settings WHERE key = ?').get(key); return r ? JSON.parse(r.value) : undefined; },
  set(key: string, value: unknown) { db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, JSON.stringify(value)); },
  del(key: string) { db.prepare('DELETE FROM settings WHERE key = ?').run(key); },
};
export const assumptions = (): Settings => ({ ...DEF, ...(settings.get<Partial<Settings>>('assumptions') || {}) });

/** Wipe and re-seed with real data only: the default team (edit it to your own), default settings, and no deals.
    The TrueFan accounts come from shared/accounts.ts; the fictional demo pipeline is loaded only from Setup. */
export function seed() {
  db.transaction(() => {
    db.exec('DELETE FROM deals; DELETE FROM tasks; DELETE FROM team_members; DELETE FROM conversations; DELETE FROM account_state;');
    db.prepare("DELETE FROM settings WHERE key IN ('assumptions', 'seeded_at', 'conv_seeded_at')").run();
    DEF_TEAM.forEach(m => team.put({ ...m }));
    settings.set('assumptions', DEF);
    settings.set('seeded_at', stamp());
    settings.set('conv_seeded_at', stamp());
    settings.set('brand', 'truefan');
    settings.set('data_version', 4);
    starterPipeline(DEF).forEach(d => deals.put(d));
  })();
  loadDemo();
}

/** Add the sample conversations for whichever sample deals exist. Connected Google accounts are kept. */
export function seedConversations() {
  const have = new Set(conversations.all().map(c => c.id));
  for (const c of buildConversations(deals.all(), team.all())) if (!have.has(c.id)) conversations.put(c);
  settings.set('conv_seeded_at', stamp());
}

/** One-time upgrade of a database made by the earlier (Ether-branded) version of this app:
    sample deals and conversations are replaced with the TrueFan samples, renamed stages and roles
    are mapped, and the old seat-based sizing settings are reset. Deals you added are kept. */
export function migrateBrand() {
  if (settings.get('brand') === 'truefan') return false;
  const STAGE: Record<string, string> = { 'Use-case workshop': 'Creative workshop', 'Guided trial': 'Pilot campaign' };
  const DSTAGE: Record<string, string> = { 'Scoping': 'Brief', 'Security review': 'Script & consent', 'Build': 'Shoot & avatar', 'UAT': 'Data & integration', 'Sign-offs': 'QA & approvals', 'Hypercare': 'Scale-up' };
  const DEP: Record<string, string> = { 'Ether cloud': 'Self-serve Studio', 'Own VPC': 'API integration', 'On-prem': 'API integration' };
  db.transaction(() => {
    const samples = new Map(buildSample(new Date()).map(d => [d.id, d]));
    for (const d of deals.all()) {
      if (samples.has(d.id) && /^ETH-/.test(d.code || '')) { deals.put({ ...samples.get(d.id)!, updatedAt: stamp() }); continue; }
      const n = { ...d, stage: STAGE[d.stage] || d.stage, deployment: DEP[d.deployment || ''] || d.deployment, code: (d.code || '').replace(/^ETH-/, 'TF-') };
      if (n.dep) n.dep = { ...n.dep, stage: DSTAGE[n.dep.stage] || n.dep.stage };
      deals.put(n);
    }
    for (const m of team.all()) {
      const role = m.role === 'Forward-deployed engineer' ? 'Solutions engineer' : m.role;
      team.put({ ...m, role, email: (m.email || '').replace(/@ether\.example$/, '@truefan.example') });
    }
    for (const c of conversations.all()) if (c.source === 'sample') conversations.del(c.id);
    settings.set('assumptions', DEF);
  })();
  seedConversations();
  settings.set('brand', 'truefan');
  return true;
}

/** Version 2: real data by default. Removes the fictional sample deals and conversations
    (load them again from Setup if you want them) and moves sizing to the ₹10–15 L deal band. */
export function migrateRealData() {
  if ((settings.get<number>('data_version') || 1) >= 2) return 0;
  const n = removeDemo();
  const cur = assumptions() as Settings & Record<string, unknown>;
  settings.set('assumptions', { ...DEF, aes: cur.aes || DEF.aes, fdes: cur.fdes || DEF.fdes, prob: cur.prob || DEF.prob });
  settings.set('data_version', 2);
  return n;
}

/** Version 3: the pipeline starts with suggested plays for real accounts, so no screen is empty. */
export function migrateStarter() {
  if ((settings.get<number>('data_version') || 1) >= 3) return 0;
  const add = starterPipeline(assumptions()).filter(d => !deals.get(d.id));
  add.forEach(d => deals.put(d));
  settings.set('data_version', 3);
  return add.length;
}

/** Version 4: the fictional demo pipeline is loaded by default so every screen has data. Remove it in Setup. */
export function migrateDemoDefault() {
  if ((settings.get<number>('data_version') || 1) >= 4) return 0;
  const n = loadDemo();
  settings.set('data_version', 4);
  return n;
}

export function ensureSeeded() {
  if (!settings.get('seeded_at')) { seed(); return true; }
  migrateBrand();
  migrateRealData();
  migrateStarter();
  migrateDemoDefault();
  // Databases created before conversations existed get the sample conversations once.
  if (!settings.get('conv_seeded_at')) seedConversations();
  return false;
}
