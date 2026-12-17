/* Server-side access checks. In this local demo the caller is named by the X-Demo-User header
   (the "Viewing as" switcher). In production the identity would come from single sign-on and
   these same checks would run on every route. */
import type { NextFunction, Request, Response } from 'express';
import { acc, atLeast } from '../shared/logic';
import type { Level, Member } from '../shared/types';
import { team } from './db';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express { interface Request { member?: Member } }
}

export class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }

export function currentMember(req: Request): Member | undefined {
  if (req.member) return req.member;
  const id = String(req.get('X-Demo-User') || '').trim();
  const m = id ? team.get(id) : undefined;
  req.member = m;
  return m;
}

/** Allow the request if the caller has at least `level` on any one of the modules. */
export function requireAccess(mods: string | string[], level: Level) {
  const list = Array.isArray(mods) ? mods : [mods];
  return (req: Request, res: Response, next: NextFunction) => {
    const m = currentMember(req);
    if (!m) return res.status(401).json({ error: 'Unknown user. Send X-Demo-User with a team member id.' });
    if (m.status === 'Suspended') return res.status(403).json({ error: 'This account is suspended.' });
    if (!list.some(mod => atLeast(acc(mod, m), level))) {
      return res.status(403).json({ error: `Your role does not have ${level} access to ${list.join(' or ')}.` });
    }
    next();
  };
}

export const has = (req: Request, mod: string, level: Level) => { const m = currentMember(req); return !!m && atLeast(acc(mod, m), level); };

/** Modules whose screens read the deal list. */
export const DEAL_READERS = ['dashboard', 'analytics', 'inbound', 'deals', 'accounts', 'deployments', 'companies', 'contacts', 'tasks'];

/* Which fields a non-deal editor may change:
   - solutions engineers with Edit on campaign delivery can change the deployment card (and its engineer) on a view-only deal;
   - anyone with Edit on tasks can tick off a deal's next step. */
const DEP_FIELDS = new Set(['dep', 'fde']);
const TASK_FIELDS = new Set(['nextStep', 'nextDate', 'lastTouchAt', 'touches']);
export function canPatchDeal(req: Request, keys: string[]) {
  if (has(req, 'deals', 'edit')) return true;
  if (keys.length && keys.every(k => DEP_FIELDS.has(k)) && has(req, 'deployments', 'edit')) return true;
  if (keys.length && keys.every(k => TASK_FIELDS.has(k)) && has(req, 'tasks', 'edit')) return true;
  return false;
}
