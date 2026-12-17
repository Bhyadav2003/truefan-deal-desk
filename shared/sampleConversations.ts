/* Sample recorded conversations for the sample deals, so the Conversations screen can be tried
   without connecting Google accounts. Every company, person and line here is fictional.
   Times are anchored to each deal's received date, so they stay relative to today. */
import type { Conversation, ConvLine, ConvMessage, ConvParty, Deal, Member } from './types';

type Raw = [hoursAfterReceived: number, who: string, body: string];

export function buildConversations(deals: Deal[], team: Member[], nowMs = Date.now()): Conversation[] {
  const D = new Map(deals.map(d => [d.id, d]));
  const M = new Map(team.map(m => [m.id, m]));
  const out: Conversation[] = [];
  const at = (d: Deal, h: number) => new Date(Math.min(+new Date(d.receivedAt) + h * 36e5, nowMs - 15 * 6e4)).toISOString();
  const person = (d: Deal, first: string): ConvParty => {
    const p = [d.from, ...(d.stakeholders || [])].find(x => x?.name && x.name.replace(/^Dr\.\s*/, '').startsWith(first));
    return p ? { name: p.name, email: p.email } : { name: first };
  };
  const member = (id: string): ConvParty => { const m = M.get(id); return { name: m?.name || id, email: m?.email, internal: true }; };
  const party = (d: Deal, who: string) => (/^m\d+$/.test(who) ? member(who) : person(d, who));
  const fmt = (p: ConvParty) => (p.email ? `${p.name} <${p.email}>` : p.name || '');

  function email(id: string, dealId: string, accountId: string, title: string, msgs: Raw[], o: { alsoIn?: string[]; cc?: string[] } = {}) {
    const d = D.get(dealId); if (!d) return;
    const parties = new Map<string, ConvParty>();
    const messages: ConvMessage[] = msgs.map(([h, who, body], i) => {
      const from = party(d, who);
      const to = party(d, i === 0 ? (/^m\d+$/.test(who) ? (d.from?.name || '').replace(/^Dr\.\s*/, '').split(' ')[0] : accountId) : msgs[i - 1][1]);
      [from, to].forEach(p => parties.set(p.email || p.name || '', p));
      return { at: at(d, h), from: fmt(from), to: fmt(to), cc: (o.cc || []).map(w => fmt(party(d, w))).join(', '), body, dir: from.internal ? 'out' : 'in' };
    });
    (o.cc || []).forEach(w => { const p = party(d, w); parties.set(p.email || p.name || '', p); });
    out.push({ id, kind: 'email', accountId, alsoIn: o.alsoIn, dealId, title, participants: [...parties.values()], startedAt: messages[0].at, lastAt: messages[messages.length - 1].at, source: 'sample', messages });
  }

  function talk(id: string, kind: 'meeting' | 'call', dealId: string, accountId: string, title: string, h: number, mins: number, who: string[], lines: [string, string][], o: { alsoIn?: string[]; recording?: string; summary?: Conversation['summary']; notes?: string } = {}) {
    const d = D.get(dealId); if (!d) return;
    const start = at(d, h);
    const step = (mins * 60_000) / Math.max(lines.length, 1);
    const transcript: ConvLine[] = lines.map(([w, text], i) => { const p = party(d, w); return { at: new Date(+new Date(start) + i * step).toISOString(), speaker: p.name || w, text, internal: !!p.internal }; });
    out.push({
      id, kind, accountId, alsoIn: o.alsoIn, dealId, title, participants: who.map(w => party(d, w)), startedAt: start,
      lastAt: new Date(+new Date(start) + mins * 60_000).toISOString(), durationMin: mins, source: 'sample', transcript, notes: o.notes,
      recording: o.recording ? { label: o.recording } : undefined, summary: o.summary ? { ...o.summary, at: start } : undefined,
    });
  }

  /* Kaveri Mart: scheduling discovery (Riya's mailbox, solutions engineer copied) */
  email('cv-s01-e1', 's01', 'm3', 'Re: Diwali personalised videos for Kaveri Mart', [
    [3, 'm3', 'Hi Ananya,\n\nThanks for the detailed note on the Diwali campaign. Could we do a 45-minute discovery call with you, Vikram and Neha this week? I will bring Ishita, who runs our festive campaigns, and a sample video greeting a Kaveri Mart member by name in Kannada.\n\nBest,\nRiya'],
    [20, 'Ananya', 'Hi Riya,\n\nThursday 3 pm works for all three of us. Vikram will want to know how member data reaches you from MoEngage and whether it leaves India.\n\nAnanya'],
    [22, 'm3', 'Perfect, invite sent for Thursday 3 pm. Ishita will cover the MoEngage and Gupshup hookup and data handling. Could you share the offer fields you would want in the video (store name, offer, points balance)?\n\nRiya'],
  ], { cc: ['m9'], alsoIn: ['m9'] });

  /* Sampark Telecom: proposal questions from procurement (Riya's mailbox, solutions engineer copied) */
  email('cv-s03-e1', 's03', 'm3', 'TrueFan AI proposal: bill-explainer videos and AI avatar', [
    [150, 'm3', 'Hi Kabir,\n\nAttached is our proposal covering personalised bill-explainer videos, plan-upgrade nudges and the real-time AI avatar, with a phased rollout starting with postpaid customers in two circles.\n\nHappy to walk your team through it.\n\nRiya'],
    [175, 'Ritu', 'Hi Riya,\n\nI have taken over the commercial review from Kabir. Three points before we can schedule the review with our CDO:\n1. We need quarterly billing, not annual upfront.\n2. Please confirm subscriber bill data is processed and stored in India and deleted after the campaign.\n3. Can the per-video price be held if launch slips by a quarter?\n\nRitu Bansal, Procurement'],
    [181, 'm3', 'Hi Ritu,\n\n1. Quarterly billing is fine.\n2. Yes: bill data is processed in India and deleted after each run; Aditya will send the data-flow diagram today.\n3. Let me confirm with our deal desk and come back by Friday.\n\nRiya'],
    [199, 'Ritu', 'Thanks Riya. Point 3 is the one our CFO will ask about. Please send it before the review.\n\nRitu'],
  ], { cc: ['m8'], alsoIn: ['m8'] });

  talk('cv-s03-m1', 'meeting', 's03', 'm3', 'Sampark x TrueFan AI: creative workshop', 96, 55, ['m3', 'm8', 'Kabir', 'Manish', 'Ritu'], [
    ['m3', 'Thanks for making time. The goal today is to agree which two video use cases go into the first phase.'],
    ['Kabir', 'Bill explainers are the priority. Bill queries are our biggest call driver, and most are about one-time charges.'],
    ['m8', 'We can generate a 30-second video per customer within an hour of the bill, in Hindi or English, naming their plan and each charge. For the pilot we would take a daily bill file rather than live access.'],
    ['Manish', 'A daily file is important. Security will not approve live access to billing in phase one.'],
    ['m8', 'Understood. Phase one needs a masked daily file only. Real-time generation through the API can come later.'],
    ['Kabir', 'What about the AI avatar on the app? Product has been asking for it.'],
    ['m3', 'The avatar needs the app SDK and a knowledge base, which adds a second integration. I would suggest phase two so phase one launches in six weeks.'],
    ['Ritu', 'Our procurement cycle is about six weeks, so the proposal needs to land this month if we want a Q1 start.'],
    ['m3', 'We will send it by Friday with a phased plan and pricing per phase.'],
    ['Manish', 'Please include the SOC 2 and ISO 27001 reports with it. Otherwise it stalls with my team.'],
    ['m8', 'I will attach our security pack and the data-flow diagram.'],
  ], {
    alsoIn: ['m8'], recording: 'Recording in the organiser\'s Google Drive (sample, no file)',
    summary: { summary: 'Sample summary. Sampark wants personalised bill-explainer videos first: bill queries are its biggest call driver. Phase one uses a masked daily bill file, not live billing access; the real-time AI avatar moves to phase two because it needs the app SDK. Procurement takes about six weeks, so the proposal must land this month for a Q1 start.', nextSteps: ['Riya: send the phased proposal with pricing per phase by Friday', 'Aditya: attach the SOC 2 / ISO 27001 pack and data-flow diagram'], risks: ['Security will not approve live billing access in phase one', 'Six-week procurement cycle puts a Q1 start at risk'], sentiment: 'positive', at: '' },
  });

  talk('cv-s03-c1', 'call', 's03', 'm3', 'Call with Manish Arora (IT security) on data handling', 205, 14, ['m3', 'Manish'], [
    ['Manish', 'I went through the questionnaire. Two gaps: you did not say how long bill files are kept, and whether your staff can see generated videos.'],
    ['m3', 'Files are deleted after each run and videos expire after 30 days by default, and you can set it shorter. Our staff cannot view customer videos unless you raise a support ticket and approve it.'],
    ['Manish', 'Good. Put both in writing and I can sign off the security section this week.'],
    ['m3', 'I will email it today.'],
  ], { recording: 'Phone recording link added by hand (sample, no file)', notes: 'Logged by hand after a phone call.' });

  /* Arogya Hospitals: pilot check-in and IT questions (Meera and Sana) */
  talk('cv-s04-m1', 'meeting', 's04', 'm5', 'Arogya pilot check-in: patient pre-admission videos', 200, 40, ['m5', 'm7', 'Meera', 'Arvind'], [
    ['m5', 'We are two weeks into the pilot. How are patients responding to the pre-admission videos?'],
    ['Meera', 'Two hospitals use them. Missed fasting instructions dropped noticeably, and patients like hearing it from their own doctor in Tamil.'],
    ['m7', 'We saw the same in view rates. The Malayalam versions are watched less, mostly because patients in Kerala have not saved the WhatsApp number.'],
    ['Meera', 'That is fair. Our front desk can ask patients to save the number at booking.'],
    ['m7', 'Good. I will also add an SMS fallback link for anyone who does not open WhatsApp within a day.'],
    ['Arvind', 'Before we extend to more hospitals I need the admission feed to stay masked. No patient names leave our Azure tenant.'],
    ['m7', 'Agreed. We only receive a first name, admission date, ward and doctor; everything else stays with you.'],
    ['m5', 'Then the plan is the front-desk change this week, the SMS fallback, and a readout with your COO at the end of the pilot.'],
  ], { alsoIn: ['m7'], recording: 'Recording in the organiser\'s Google Drive (sample, no file)' });

  email('cv-s04-e1', 's04', 'm7', 'Masked admission feed for the Arogya pilot', [
    [215, 'm7', 'Hi Arvind,\n\nAs promised, here is the field list for the admission feed: first name, admission date, ward, treating doctor and language. Nothing else is needed to generate the video.\n\nSana'],
    [240, 'Arvind', 'Thanks Sana. That works. One question: can we limit which doctors\' avatars are used to the six who signed consent?\n\nArvind'],
    [243, 'm7', 'Yes. Only the six consented avatars are enabled for your account, and adding a doctor needs a new signed consent form.\n\nSana'],
  ], { cc: ['m5'], alsoIn: ['m5'] });

  /* SevaConnect: pilot review (Riya, with Aditya) */
  talk('cv-s14-m1', 'meeting', 's14', 'm3', 'SevaConnect pilot: week 2 review', 300, 35, ['m3', 'm8', 'Gaurav', 'Imran', 'Swati'], [
    ['Gaurav', 'The training team likes the AI-presenter videos, but they want to change a line without re-shooting.'],
    ['m8', 'That is how it works: edit the script in Studio and the video regenerates in minutes. I will turn on editing for your training leads today.'],
    ['Imran', 'The Hindi versions are good. Bengali lip-sync is weaker on fast speech.'],
    ['m8', 'We have an improved Bengali voice model. I can switch your pilot over this week and we compare.'],
    ['Swati', 'For the role-play avatar, agents need it inside Teams, not another tab.'],
    ['m3', 'Noted. The real-time avatar can join a Teams call; let us scope that for the readout.'],
    ['Gaurav', 'If the Bengali results improve, I am comfortable taking this to our COO.'],
  ], { alsoIn: ['m8'], recording: 'Recording in the organiser\'s Google Drive (sample, no file)' });

  email('cv-s14-e1', 's14', 'm8', 'Hindi and Bengali training videos', [
    [330, 'm8', 'Hi Imran,\n\nWe switched your pilot to the improved Bengali voice model yesterday. Could your trainers compare 20 videos in each language against last week?\n\nAditya'],
    [352, 'Imran', 'Hi Aditya,\n\nWe compared 25 Bengali videos. Lip-sync is clearly better; four of five trainers said they would use them as-is. Hindi was already fine.\n\nImran'],
  ], { cc: ['m3'], alsoIn: ['m3'] });

  /* Pratham Securities: compliance annex (Arjun, Karan copied) */
  email('cv-s15-e1', 's15', 'm4', 'Revised proposal and compliance annex', [
    [120, 'Varun', 'Hi Arjun,\n\nOur CISO Anjali and Compliance have reviewed the first proposal. We need an annex covering data handling and SEBI-approved disclaimers in every video before this goes to the board.\n\nVarun'],
    [124, 'm4', 'Hi Varun,\n\nUnderstood. Karan will draft the annex with the disclaimer handling and our SOC 2 controls. Could Anjali take a 20-minute call to confirm what she wants covered?\n\nArjun'],
    [150, 'Varun', 'Anjali is free tomorrow at 11.\n\nVarun'],
  ], { cc: ['m6', 'Anjali'], alsoIn: ['m6'] });

  talk('cv-s15-c1', 'call', 's15', 'm4', 'Call with Anjali Mehta (CISO)', 170, 18, ['m4', 'm6', 'Anjali'], [
    ['Anjali', 'Three things for the annex: where client data is processed, how long it is kept, and how you stop a wrong number appearing in a portfolio video.'],
    ['m6', 'Processing stays in India and data is deleted after each run. Every video is generated from your file only, and we can run a QA sample before each send.'],
    ['Anjali', 'And the disclaimers?'],
    ['m6', 'The disclaimer is a fixed, approved end card that no variable can change, so Compliance approves it once.'],
    ['Anjali', 'Put the QA sampling process in the annex. If that is in order I can approve it.'],
    ['m4', 'We will send the revised proposal with the annex by Monday.'],
  ], { alsoIn: ['m6'], recording: 'Phone recording link added by hand (sample, no file)', notes: 'Logged by hand after a phone call.' });

  /* Navyug Small Finance Bank: discovery before the workshop (Arjun, with Karan) */
  talk('cv-s02-m1', 'meeting', 's02', 'm4', 'Navyug discovery: card activation videos', 30, 45, ['m4', 'm6', 'Rohit', 'Priya', 'Lakshmi'], [
    ['Rohit', 'Card activation is under 40 percent. The board wants 60 by year end.'],
    ['Priya', 'Most customers never open the activation SMS. It looks like every other bank message.'],
    ['m6', 'That is a good first use case. A short video in the customer\'s language, naming their card and showing the three activation taps, sent on WhatsApp.'],
    ['Lakshmi', 'Every line about fees or limits has to be pre-approved by Compliance. No exceptions.'],
    ['m4', 'Then let us run a creative workshop with your marketing and compliance teams to lock the script and its variables.'],
    ['Rohit', 'Agreed. Priya will set it up.'],
  ], { alsoIn: ['m6'], recording: 'Recording in the organiser\'s Google Drive (sample, no file)' });

  /* Deccan Auto Components: security questionnaire (Arjun) */
  email('cv-s05-e1', 's05', 'm4', 'Vendor security questionnaire', [
    [200, 'Kavita', 'Hi Arjun,\n\nPlease find our vendor security questionnaire attached. Our IT committee meets on the 25th, so we need it back a week before.\n\nKavita Joshi'],
    [205, 'm4', 'Thanks Kavita. Vivek is filling in the technical sections and attaching our SOC 2 Type II and ISO 27001 reports; we will return it well before the deadline.\n\nArjun'],
  ], { cc: ['m10'], alsoIn: ['m10'] });

  /* Jeevan Pharma: kickoff after the win (Riya) */
  email('cv-s13-e1', 's13', 'm3', "Kickoff: Doctors' Day greetings", [
    [500, 'm3', 'Hi Anil,\n\nThank you again for choosing TrueFan AI. Sana will lead delivery. Could we hold a kickoff next week with your compliance team and IT to lock the greeting script and the HCP list?\n\nRiya'],
    [510, 'Anil', 'Hi Riya,\n\nWednesday works. Ruchi will join for compliance and Hemant for IT.\n\nAnil'],
  ], { cc: ['m7'], alsoIn: ['m7'] });

  /* RapidRoute Logistics: booking discovery (Meera) */
  email('cv-s06-e1', 's06', 'm5', 'Discovery call: rider onboarding videos', [
    [30, 'm5', 'Hi Farah,\n\nCould we book 30 minutes to understand your rider onboarding today? I will bring a sample safety video in Tamil and Kannada made in AI Studio.\n\nMeera'],
    [60, 'Farah', 'Hi Meera,\n\nNext week is better, our peak season ends Friday. Tuesday or Wednesday afternoon?\n\nFarah'],
  ]);

  return out;
}
