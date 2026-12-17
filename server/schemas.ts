/* Request body validation. Unknown keys are stripped. */
import { z } from 'zod';
import { STAGES } from '../shared/logic';

const str = (max = 2000) => z.string().max(max);
const opt = (max = 2000) => str(max).optional();
const date = z.string().max(40);

export const Person = z.object({ name: str(200), title: opt(200), email: opt(320), role: opt(60), verified: z.boolean().optional() });
const Touch = z.object({ at: date, kind: str(40), note: opt(4000), by: opt(100) });
const Integration = z.object({ name: str(200), status: str(40) });
const Approval = z.object({ name: str(300), owner: str(40), status: str(40) });
const Deployment = z.object({
  stage: str(60), effortDays: z.number().min(0).max(10000).nullable().optional(), loggedHours: z.number().min(0).max(1e6).optional(),
  goLive: opt(40), integrations: z.array(Integration).max(100).optional(), approvals: z.array(Approval).max(100).optional(),
  compliance: z.array(str(1000)).max(100).optional(), risks: opt(4000),
});
const Form = z.object({ name: str(200), title: opt(200), email: str(320), phone: opt(60), company: str(200), size: str(60), message: opt(10000) });

const dealFields = {
  code: opt(40), company: str(200), domain: opt(253), industry: opt(200), hq: opt(200),
  employees: z.number().min(0).max(1e8).nullable().optional(), channel: opt(40), receivedAt: date, subject: opt(1000),
  from: Person.partial().optional(), stakeholders: z.array(Person).max(100).optional(), body: opt(100000),
  useCases: z.array(str(300)).max(50).optional(), cases: z.array(str(40)).max(50).optional(), deployment: opt(40),
  systems: z.array(str(200)).max(100).optional(),
  signals: z.object({ timeline: z.boolean().optional(), replacing: z.boolean().optional(), security: z.boolean().optional() }).optional(),
  seniority: opt(20), engagement: z.object({ replied: z.boolean().optional(), meeting: z.boolean().optional(), more: z.boolean().optional() }).optional(),
  stage: z.enum(STAGES as [string, ...string[]]), ae: opt(100), fde: opt(100), nextStep: opt(1000), nextDate: opt(40),
  cadenceDays: z.number().min(0).max(365).optional(), closeDate: opt(40), amount: z.union([z.number().min(0), z.literal('')]).optional(),
  tierOverride: z.enum(['', '1', '2', '3']).optional(), firstReplyAt: opt(40), lastTouchAt: opt(40),
  touches: z.array(Touch).max(1000).optional(), notes: opt(20000), dep: Deployment.optional(),
  stageAt: opt(40), wonAt: opt(40), lostAt: opt(40), lostFrom: opt(60), verifiedAt: opt(40),
  draftReply: opt(50000), draftProposal: opt(50000), threadId: opt(200), threadUrl: opt(2000), form: Form.optional(), accountId: opt(80), oppId: opt(80),
};

export const DealCreate = z.object({ id: str(80).regex(/^[\w-]+$/), ...dealFields });
/** PATCH: any subset of fields; server-computed stage dates are ignored. */
export const DealPatch = z.object(dealFields).partial().omit({ stageAt: true, wonAt: true, lostAt: true, lostFrom: true })
  .refine(p => Object.keys(p).length > 0, 'Nothing to update');

const taskFields = { title: str(500), due: opt(40), owner: opt(100), dealId: opt(80), done: z.boolean().optional(), createdAt: opt(40), doneAt: opt(40) };
export const TaskCreate = z.object({ id: str(80).regex(/^[\w-]+$/), ...taskFields });
export const TaskPatch = z.object(taskFields).partial();

const Level = z.enum(['edit', 'view', 'none']);
const Status = z.enum(['Active', 'Invited', 'Suspended']);
const Role = z.enum(['Admin', 'Sales leader', 'Account executive', 'Solutions engineer', 'Leadership viewer']);
export const MemberCreate = z.object({ name: str(200).min(1), email: z.email().max(320), title: opt(200), role: Role.exclude(['Admin']).default('Account executive') });
export const MemberPatch = z.object({ role: Role.optional(), status: Status.optional(), access: z.record(z.string().max(40), Level).optional() })
  .refine(p => Object.keys(p).length > 0, 'Nothing to update');

const money = z.number().min(0).max(1e12);
export const SettingsPut = z.object({
  dealMin: money, dealMax: money, campaignsPerYear: z.number().min(1).max(52),
  aes: str(500), fdes: str(500), prob: z.record(z.enum(STAGES as [string, ...string[]]), z.number().min(0).max(100)),
}).partial();

export const ExtractReq = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('email'), from: str(500).default(''), cc: str(2000).default(''), subject: str(1000).default(''), body: str(100000).default('') }),
  z.object({ kind: z.literal('form'), form: Form }),
  z.object({ kind: z.literal('gmail'), threadId: str(200), threadUrl: opt(2000), messages: z.array(z.record(z.string(), z.unknown())).max(10) }),
]);
export const DealRef = z.object({ dealId: str(80) });
export const VerifyParseReq = z.object({ people: z.array(z.object({ name: str(200), email: opt(320) })).max(50), raw: str(100000) });
export const DraftReq = z.object({ dealId: str(80), body: str(50000) });

/* conversations */
const https = z.string().max(2000).refine(u => u === '' || /^https:\/\/[^\s<>"]+$/i.test(u), 'must be an https:// link');
export const ConvCreate = z.object({
  kind: z.enum(['call', 'meeting']), dealId: str(80), title: str(300).min(1), at: date, durationMin: z.number().int().min(0).max(1440).optional(),
  participants: opt(2000), recordingUrl: https.optional(), transcript: opt(200000), notes: opt(20000),
});
export const ConvPatch = z.object({ dealId: z.union([str(80), z.null()]).optional(), title: opt(300), notes: opt(20000), recordingUrl: https.optional() })
  .refine(p => Object.keys(p).length > 0, 'Nothing to update');
export const SyncReq = z.object({ memberId: opt(80) });

const Logged = z.object({ id: str(80), title: str(300), at: opt(40), areas: z.array(str(40)).max(8), note: opt(2000), by: opt(100) });
export const AccountPatch = z.object({
  owner: opt(100), sentiment: z.enum(['', 'Positive', 'Neutral', 'At risk']).optional(), lastContact: opt(40), renewal: opt(40), notes: opt(20000),
  dismissed: z.array(str(80)).max(100).optional(), logged: z.array(Logged).max(200).optional(),
}).refine(p => Object.keys(p).length > 0, 'Nothing to update');
