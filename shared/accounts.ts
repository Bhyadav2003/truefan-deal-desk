/* Account management: TrueFan AI's real client accounts, as published on truefan.ai.
   Every campaign below comes from a TrueFan case study (truefan.ai/case-study/...) or a client card
   on the truefan.ai homepage, and links to its source. Nothing here is invented: where the site
   does not say something (a date, an industry, a contract value), it is left out.
   Opportunities are suggestions, not facts: plays built from TrueFan's own industry playbooks and
   from what TrueFan has already delivered for other clients, each with that proof linked. */
import type { AccountState, Deal, Settings } from './types';

export type Area = 'moments' | 'lifecycle' | 'acquisition' | 'partners' | 'workforce' | 'support' | 'localise' | 'realtime';
/** Solution areas used for the whitespace matrix: [id, name, short column label]. */
export const AREAS: [Area, string, string][] = [
  ['moments', 'Celebration and festive moments', 'Moments'],
  ['lifecycle', 'Customer lifecycle, retention and cross-sell nudges', 'Lifecycle'],
  ['acquisition', 'Performance ads, launches and lead generation', 'Acquisition'],
  ['partners', 'Partner, dealer, merchant and HCP engagement', 'Partners'],
  ['workforce', 'Employee and frontline onboarding, training and recognition', 'Workforce'],
  ['support', 'Support, product and process explainers', 'Explainers'],
  ['localise', 'Vernacular localisation and dubbing', 'Vernacular'],
  ['realtime', 'Real-time API, avatars and interactive bots', 'Real-time'],
];
export const AREA_NAME = Object.fromEntries(AREAS.map(a => [a[0], a[1]])) as Record<Area, string>;

export interface Campaign { title: string; year?: string; what: string; stats: string[]; areas: Area[]; url: string; source: 'Case study' | 'truefan.ai homepage' }
export type OppKind = 'Upsell' | 'Cross-sell';
export interface Opp { id: string; kind: OppKind; area: Area; title: string; useCase: string[]; why: string; proof: string[]; size: 'S' | 'M' | 'L'; tailored: boolean }
export type Sector = 'bfsi' | 'consumer-internet' | 'travel' | 'health' | 'retail' | 'auto-industrial' | 'education' | 'enterprise' | 'media' | 'real-estate' | 'other';
export interface Account {
  id: string; name: string; industry: string; sector: Sector;
  /** How we know they are a TrueFan account. */
  status: 'Published case study' | 'Featured on truefan.ai' | 'Named by your team';
  campaigns: Campaign[];
  note?: string;
  opps?: Omit<Opp, 'tailored'>[];
}

const CS = 'https://www.truefan.ai/case-study/';
const HOME = 'https://www.truefan.ai/';
const cs = (slug: string) => CS + slug;

/** Proof points: delivered work you can point a client to. [label, link] */
export const REF: Record<string, [string, string]> = {
  'zomato-md': ["Zomato Mother's Day: 3,50,000+ videos through TrueFan's API", cs('case-study-zomato-mothers-day')],
  'zomato-awards': ['Zomato Restaurant Awards: Boman Irani messages to restaurant nominees', cs('case-study-zomato-restaurant-awards')],
  'urban-company': ['Urban Company: 9,559 personalised COO videos to service professionals', cs('case-study-urban-company')],
  'apna': ['apna: a 10-minute shoot became 5L+ personalised videos', HOME],
  'upgrad': ['upGrad: 108 lecture videos in 4 languages in 3 days', cs('case-study-upgrad')],
  'bata': ['Bata: celebrity films localised into 6 languages', cs('case-study-bata')],
  'spicejet': ['SpiceJet: 7,000+ personalised CEO videos to employees', cs('case-study-spicejet')],
  'amazon': ['Amazon: employees as the face of the Sambhav event', cs('case-study-amazon')],
  'bharatpe': ['BharatPe: Rohit Sharma AI avatar across the merchant lifecycle, 80K+ merchants', HOME],
  'asahi': ['Asahi India Glass: 500 dealer birthday videos', cs('case-study-asahi-campaign')],
  'jk-maxx': ['JK Maxx Paints: 10,500+ Diwali wishes to distributors and retailers', cs('case-study-jk-max-paints-dowali-campaign')],
  'kohler': ['Kohler: Diwali leadership videos for employees, architects and dealers', cs('case-study-kohler')],
  'godrej': ['Godrej: product explainer with a mascot', HOME],
  'samsonite': ['Samsonite: interactive WhatsApp bot with Gupshup', cs('case-study-samsonite')],
  'dbs': ['DBS: 26,446 videos on WhatsApp, a script for each engagement stage', cs('case-study-dbs-campaign')],
  'icici-pru': ['ICICI Prudential: 10,000+ agent videos with Suryakumar Yadav', cs('case-study-icici-prudential')],
  'goibibo': ['Goibibo: WhatsApp cross-sell nudges, read rates up 17%', cs('case-study-goibibo-boosted-funnel-conversions-and-cross-sell-with-true-fan-ai-personalized-videos')],
  'hero': ['Hero MotoCorp: 24,00,381 festive videos in each customer\'s language', cs('case-study-hero-motocorp-sales')],
  'home-centre': ['Home Centre: persona videos for repeat, loyal and lapsed shoppers', cs('case-study-homecentre')],
  'style-baazar': ['Style Baazar: EOSS, Durga Puja and Diwali campaigns in Bengali, Hindi and Bhojpuri', cs('case-study-style-baazar-end-of-season-sale')],
  'cipla': ["Cipla: 6,400+ Doctors' Day greetings with Vidya Balan", cs('case-study-cipla-doctors-day-case-study')],
  'olyv': ['Olyv: 28 tailored celebrity performance ads', cs('case-study-olyv-end-to-end-content-campaign')],
  'dyson': ['Dyson: trial data capture, then WhatsApp nudges sent by promoters', cs('case-study-dyson')],
  'deltin': ['Deltin Royale: 27,986 Diwali videos for employees and top customers', cs('case-study-deltin-royale')],
  'indomie': ["Indomie: 67,382 Mother's Day videos, WhatsApp-first", cs('case-study-indomie-mothers-day')],
  'hamleys': ['Hamleys: 52,245 Santa videos replying to children\'s letters', cs('case-study-hamleys-christmas')],
  'bfsi': ['TrueFan BFSI playbook: cross-sell 15–25%, retention 20–35%, training cost −70%', HOME + 'industry/powering-the-full-bfsi-journey-with-gen-ai'],
};

/* ---------- The accounts ---------- */
export const ACCOUNTS: Account[] = [
  {
    id: 'zomato', name: 'Zomato', industry: 'Food delivery and consumer internet', sector: 'consumer-internet', status: 'Published case study',
    campaigns: [
      { title: "Mother's Day", year: '2024', what: "Celebrity videos with Neena Gupta and Sonali Bendre, personalised for each mother and generated in real time through TrueFan's API.", stats: ['3,50,000+ unique videos', '3,54,000 videos in one day', 'Record single-day orders'], areas: ['moments', 'realtime'], url: cs('case-study-zomato-mothers-day'), source: 'Case study' },
      { title: "Father's Day", what: 'Personalised Father\'s Day videos with Anupam Kher and Boman Irani.', stats: ['2,50,000+ videos shared on social'], areas: ['moments', 'realtime'], url: cs('case-study-zomato-fathers-day'), source: 'Case study' },
      { title: 'Raksha Bandhan', year: '2024', what: 'Sara Ali Khan and Rajkummar Rao in videos personalised with sibling names.', stats: ['Went viral on social'], areas: ['moments'], url: cs('case-study-zomato-raksha-bandhan-campaign'), source: 'Case study' },
      { title: 'Restaurant Awards', what: 'Boman Irani sent personalised messages to restaurant nominees: a B2B partner campaign.', stats: ['Restaurant partners'], areas: ['partners'], url: cs('case-study-zomato-restaurant-awards'), source: 'Case study' },
    ],
    opps: [
      { id: 'calendar', kind: 'Upsell', area: 'moments', size: 'L', title: 'Make the celebration calendar always-on',
        useCase: ["Run the next consumer moments on the API pipeline already proven on Mother's Day, Father's Day and Raksha Bandhan: Friendship Day, Diwali, New Year's Eve, Valentine's Day", 'Add regional festivals (Onam, Pongal, Durga Puja, Bihu) in the language of each city', 'Sign as an annual moments calendar rather than one campaign at a time, so each new moment is a script and a shoot, not a new build'],
        why: 'Three consumer moments already ran through the same real-time API, and Mother\'s Day drove record single-day orders. Each repeat is cheaper to launch.', proof: ['zomato-md', 'style-baazar', 'hero'] },
      { id: 'delivery-partners', kind: 'Cross-sell', area: 'workforce', size: 'L', title: 'Vernacular onboarding for delivery partners',
        useCase: ['Getting started: documents, sign-up and first login on the delivery partner app', 'How to accept an order, pick it up and complete a delivery, step by step', 'How pay-outs, incentives and peak-hour earnings work, so partners can build a good income on Zomato', 'Safety, ratings and where to get help', 'In Hindi, Tamil, Telugu, Kannada, Marathi, Bengali and more, personalised with the partner\'s name and city, sent on WhatsApp and in the partner app'],
        why: 'Delivery partners are a huge, multilingual frontline that mostly learns on the phone. TrueFan already does this kind of frontline video for Urban Company\'s service professionals.', proof: ['urban-company', 'upgrad', 'apna'] },
      { id: 'restaurant-app', kind: 'Cross-sell', area: 'partners', size: 'M', title: 'Restaurant-partner app training',
        useCase: ['Onboarding videos for new restaurants: setting up the menu, outlet timings and photos', 'Training on the restaurant partner app: accepting orders, prep times, handling issues, reading pay-outs', 'Personalised with the outlet\'s name and city, in the owner\'s language', 'Growth nudges: ads, offers and ratings tips for each outlet'],
        why: 'The Restaurant Awards campaign already proved that restaurant partners respond to personalised video. Training is the everyday version of that relationship.', proof: ['zomato-awards', 'bharatpe', 'asahi'] },
      { id: 'employees', kind: 'Cross-sell', area: 'workforce', size: 'M', title: 'Employee onboarding and internal comms',
        useCase: ['A welcome video from leadership for every new joiner, personalised with their name and team', 'Walkthroughs of tools, policies and the first-week plan', 'Work anniversaries, recognition and leadership updates at scale'],
        why: 'TrueFan has delivered personalised leadership videos to whole workforces for SpiceJet and Amazon.', proof: ['spicejet', 'amazon'] },
      { id: 'support', kind: 'Cross-sell', area: 'support', size: 'M', title: 'Support process explainers',
        useCase: ['Short explainers for the most common support contacts: delayed orders, refunds, cancellations', 'Training videos for support agents on new processes, in several languages', 'A real-time AI avatar to answer frequent questions in the app'],
        why: 'Explainer videos can reduce repeat support contacts, and the API integration already exists.', proof: ['godrej', 'samsonite'] },
    ],
  },
  {
    id: 'hdfc-bank', name: 'HDFC Bank', industry: 'BFSI · banking', sector: 'bfsi', status: 'Named by your team', campaigns: [],
    note: 'Your team lists HDFC Bank as a TrueFan account. It may appear in the logo strip on truefan.ai, which is an image this app could not read, and there is no published case study. So no campaign history is shown here: log the real campaigns below. The plays come from TrueFan\'s BFSI playbook and from DBS, ICICI Prudential, Bajaj Finserv and Shriram.',
    opps: [
      { id: 'milestones', kind: 'Cross-sell', area: 'lifecycle', size: 'L', title: 'Milestone-based cross-sell and upsell',
        useCase: ['Personalised videos at customer milestones: top-up loans, premium card upgrades, insurance add-ons', 'Plan comparisons and co-branded offers explained in a 30-second video', 'Sent on WhatsApp and in the app, one script for each engagement stage, the DBS approach'],
        why: "TrueFan's BFSI playbook reports a 15–25% cross-sell ratio and 8–15% higher order value from milestone videos.", proof: ['bfsi', 'dbs', 'goibibo'] },
      { id: 'renewals', kind: 'Cross-sell', area: 'lifecycle', size: 'M', title: 'Renewals, reactivation and win-back',
        useCase: ['FD rollover and SIP restart reminders', 'Dormant-account win-back videos', 'Birthday and anniversary wishes that carry the next best offer'],
        why: 'TrueFan cites 20–35% better retention for BFSI renewal and loyalty videos.', proof: ['bfsi', 'home-centre'] },
      { id: 'acquisition', kind: 'Cross-sell', area: 'acquisition', size: 'M', title: 'Regional-language celebrity ads and referrals',
        useCase: ['Celebrity ad variants for each region and product to lower acquisition cost', 'Referral thank-you videos personalised by name'],
        why: 'ICICI Prudential saw a 63–71% higher click-through rate and lower acquisition cost.', proof: ['icici-pru', 'olyv', 'bfsi'] },
      { id: 'branch-training', kind: 'Cross-sell', area: 'workforce', size: 'M', title: 'Branch and sales-team enablement',
        useCase: ['AI training modules for new products and compliance updates, in regional languages', 'Sales kickoff messages and personalised shout-outs for top performers'],
        why: 'TrueFan cites up to 70% lower training cost with AI training modules.', proof: ['bfsi', 'icici-pru', 'upgrad'] },
    ],
  },
  {
    id: 'bajaj-finserv', name: 'Bajaj Finserv', industry: 'BFSI · lending and insurance', sector: 'bfsi', status: 'Featured on truefan.ai',
    campaigns: [{ title: 'Festive, cross-sell and merchant activation', what: 'Celebrity-led festive greetings, cross-sell campaigns and merchant activation.', stats: ['10M+ videos in 2026'], areas: ['moments', 'lifecycle', 'partners'], url: HOME, source: 'truefan.ai homepage' }],
    opps: [
      { id: 'scale-crosssell', kind: 'Upsell', area: 'lifecycle', size: 'L', title: 'Extend cross-sell to every lifecycle stage',
        useCase: ['Pre-approved offer, EMI-card activation and insurance add-on videos at each lifecycle trigger', 'Renewal and win-back journeys for dormant customers'],
        why: 'Cross-sell is already running at 10M+ video scale, so more triggers reuse the same pipeline.', proof: ['bfsi', 'dbs'] },
      { id: 'field-training', kind: 'Cross-sell', area: 'workforce', size: 'M', title: 'Field-force and partner training',
        useCase: ['Product training modules for the sales and partner network in regional languages', 'Personalised recognition for top agents and partners'],
        why: 'TrueFan cites up to 70% lower training cost.', proof: ['bfsi', 'icici-pru', 'urban-company'] },
      { id: 'explainers', kind: 'Cross-sell', area: 'support', size: 'M', title: 'Product and EMI explainers',
        useCase: ['Explainers for loan terms, EMI schedules and app features, personalised to the customer\'s product', 'A real-time avatar for frequent questions'],
        why: 'Clear explainers cut support load and build trust in a regulated product.', proof: ['godrej', 'bfsi'] },
    ],
  },
  {
    id: 'shriram', name: 'Shriram Life and Shriram Finance', industry: 'BFSI · insurance and lending', sector: 'bfsi', status: 'Featured on truefan.ai',
    campaigns: [
      { title: 'Multi-character TVCs', what: 'AI-produced TV commercials with multiple characters.', stats: ['Multi-character TVCs'], areas: ['acquisition'], url: HOME, source: 'truefan.ai homepage' },
      { title: 'Policyholder lifecycle engagement', what: 'Personalised videos across the policyholder lifecycle.', stats: ['50K+ personalised videos'], areas: ['lifecycle'], url: HOME, source: 'truefan.ai homepage' },
    ],
    opps: [
      { id: 'renewals', kind: 'Upsell', area: 'lifecycle', size: 'M', title: 'Premium-due and renewal nudges', useCase: ['Premium-due reminders and renewal videos in the policyholder\'s language', 'Top-up and rider offers at policy anniversaries'], why: 'Lifecycle videos already run at 50K+ scale.', proof: ['bfsi'] },
      { id: 'agents', kind: 'Cross-sell', area: 'workforce', size: 'M', title: 'Agent training and recognition', useCase: ['Product training modules for agents', 'Personalised agent shout-outs and contest launches'], why: 'ICICI Prudential used agent videos to lift follow-ups.', proof: ['icici-pru', 'bfsi'] },
      { id: 'vernacular', kind: 'Cross-sell', area: 'localise', size: 'S', title: 'Localise the TVCs into regional languages', useCase: ['Dub and lip-sync the TVCs into each state\'s language'], why: 'Shriram\'s customer base is spread across many language markets.', proof: ['bata', 'upgrad'] },
    ],
  },
  { id: 'dbs', name: 'DBS Bank', industry: 'BFSI · banking', sector: 'bfsi', status: 'Published case study',
    campaigns: [{ title: 'WhatsApp engagement journey', what: 'Personalised AI videos on WhatsApp with three scripts, one for each customer engagement stage. The rollout was run with an agency.', stats: ['26,446 AI videos', 'Better customer experience'], areas: ['lifecycle'], url: cs('case-study-dbs-campaign'), source: 'Case study' }] },
  { id: 'icici-prudential', name: 'ICICI Prudential Life', industry: 'BFSI · life insurance', sector: 'bfsi', status: 'Published case study',
    campaigns: [{ title: 'Agent lead generation with Suryakumar Yadav', what: 'A celebrity introduced each agent to their prospects by name.', stats: ['10,000+ agent videos', '+63–71% CTR', 'Lower acquisition cost'], areas: ['acquisition', 'partners'], url: cs('case-study-icici-prudential'), source: 'Case study' }] },
  { id: 'axis-max-life', name: 'Axis Max Life', industry: 'BFSI · life insurance', sector: 'bfsi', status: 'Featured on truefan.ai',
    campaigns: [{ title: 'Customised ads and milestone nudges', what: 'Fully customised ads plus customer milestone and renewal nudges.', stats: ['20+ customised ads'], areas: ['acquisition', 'lifecycle'], url: HOME, source: 'truefan.ai homepage' }] },
  { id: 'bharatpe', name: 'BharatPe', industry: 'Fintech · merchant payments', sector: 'bfsi', status: 'Featured on truefan.ai',
    campaigns: [{ title: 'Merchant lifecycle with a Rohit Sharma AI avatar', what: 'Personalised credit scores, wishes and communications for merchants, delivered by an AI avatar of Rohit Sharma across the merchant lifecycle.', stats: ['80K+ merchants'], areas: ['partners', 'lifecycle', 'realtime'], url: HOME, source: 'truefan.ai homepage' }] },
  { id: 'home-credit', name: 'Home Credit', industry: 'BFSI · consumer finance', sector: 'bfsi', status: 'Published case study',
    campaigns: [{ title: 'Trust-led financial outreach', what: 'Name-personalised celebrity videos turned routine finance reminders into trusted conversations.', stats: ['Higher response rates'], areas: ['lifecycle'], url: cs('case-study-home-credit'), source: 'Case study' }] },
  { id: 'olyv', name: 'Olyv', industry: 'Fintech', sector: 'bfsi', status: 'Published case study',
    campaigns: [{ title: 'End-to-end performance content', what: 'Tailored celebrity performance ads in several languages.', stats: ['28 celebrity performance ads'], areas: ['acquisition', 'localise'], url: cs('case-study-olyv-end-to-end-content-campaign'), source: 'Case study' }] },
  {
    id: 'goibibo', name: 'Goibibo', industry: 'Travel', sector: 'travel', status: 'Published case study',
    campaigns: [{ title: 'WhatsApp re-engagement and cross-sell with Rishabh Pant', what: 'Personalised video nudges to hotel drop-offs and flight-only bookers on WhatsApp.', stats: ['Read rates +17%', 'Hotel bookings +7.5%'], areas: ['lifecycle'], url: cs('case-study-goibibo-boosted-funnel-conversions-and-cross-sell-with-true-fan-ai-personalized-videos'), source: 'Case study' }],
    opps: [
      { id: 'more-crosssell', kind: 'Upsell', area: 'lifecycle', size: 'M', title: 'More cross-sell journeys', useCase: ['Flight to hotel, cab and holiday-package nudges', 'Pre-trip and post-trip videos that carry the next booking offer'], why: 'Hotel bookings already rose 7.5% from the first cross-sell journey.', proof: ['goibibo', 'dbs'] },
      { id: 'moments', kind: 'Cross-sell', area: 'moments', size: 'M', title: 'Festive and long-weekend travel moments', useCase: ['Personalised long-weekend and festive travel greetings with a destination suggestion'], why: 'Festive moments drive travel intent.', proof: ['hero', 'zomato-md'] },
      { id: 'partners', kind: 'Cross-sell', area: 'partners', size: 'S', title: 'Hotel-partner onboarding and recognition', useCase: ['Onboarding and listing-quality training for hotel partners', 'Recognition videos for top-rated properties'], why: 'Partner quality drives conversion.', proof: ['zomato-awards', 'asahi'] },
    ] },
  { id: 'agoda', name: 'Agoda', industry: 'Travel', sector: 'travel', status: 'Published case study',
    campaigns: [{ title: 'Personalised itineraries with Ayushmann Khurrana', what: 'Users got a personalised itinerary video from Ayushmann Khurrana on a microsite.', stats: ['10K–25K+ travel videos'], areas: ['acquisition', 'realtime'], url: cs('case-study-1'), source: 'Case study' }] },
  {
    id: 'spicejet', name: 'SpiceJet', industry: 'Aviation', sector: 'travel', status: 'Published case study',
    campaigns: [{ title: '20th anniversary employee videos', what: 'Personalised videos from the CEO for every employee on the 20th anniversary.', stats: ['7,000+ personalised CEO videos'], areas: ['workforce'], url: cs('case-study-spicejet'), source: 'Case study' }],
    opps: [
      { id: 'crew-training', kind: 'Upsell', area: 'workforce', size: 'M', title: 'Crew and ground-staff training', useCase: ['Process and SOP refreshers for cabin crew and ground staff, in several languages', 'New-joiner welcome videos from leadership'], why: 'The workforce channel already worked at 7,000+ employees.', proof: ['spicejet', 'upgrad'] },
      { id: 'flyers', kind: 'Cross-sell', area: 'lifecycle', size: 'M', title: 'Flyer journey videos', useCase: ['Pre-flight and web check-in explainers', 'Birthday and loyalty-tier videos for frequent flyers'], why: 'Travel brands use journey videos for cross-sell.', proof: ['goibibo'] },
    ] },
  {
    id: 'hero-motocorp', name: 'Hero MotoCorp', industry: 'Automotive', sector: 'auto-industrial', status: 'Published case study',
    campaigns: [{ title: 'Festive celebrity campaign', what: "Personalised celebrity festive greetings in each customer's preferred language, plus an image-to-video dealer campaign.", stats: ['24,00,381 videos', '2.4M+ festive greetings', 'Record festive sales'], areas: ['moments', 'localise', 'partners'], url: cs('case-study-hero-motocorp-sales'), source: 'Case study' }],
    opps: [
      { id: 'service', kind: 'Cross-sell', area: 'lifecycle', size: 'L', title: 'Service reminders and ownership journey', useCase: ['Personalised service-due and warranty reminders in the owner\'s language', 'Ownership anniversaries with an upgrade or accessory offer'], why: 'The 2.4M festive greetings built a consented, language-tagged customer base to reach again.', proof: ['bfsi', 'home-centre'] },
      { id: 'dealer-training', kind: 'Upsell', area: 'partners', size: 'M', title: 'Dealer and mechanic training', useCase: ['Product launch training for dealer sales staff', 'Workshop and mechanic training videos in regional languages'], why: 'Dealers already received image-to-video campaigns.', proof: ['asahi', 'jk-maxx', 'urban-company'] },
    ] },
  {
    id: 'cipla', name: 'Cipla', industry: 'Pharma', sector: 'health', status: 'Published case study',
    campaigns: [{ title: "Doctors' Day greetings with Vidya Balan", what: 'Personalised celebrity greetings for doctors, giving medical reps a warm conversation starter.', stats: ['6,400+ HCP greetings'], areas: ['moments', 'partners'], url: cs('case-study-cipla-doctors-day-case-study'), source: 'Case study' }],
    opps: [
      { id: 'field-force', kind: 'Cross-sell', area: 'workforce', size: 'M', title: 'Medical-rep training', useCase: ['Therapy-area training modules for the field force, in regional languages', 'Personalised recognition for top reps'], why: 'TrueFan\'s healthcare playbook includes field-force training.', proof: ['upgrad', 'icici-pru'] },
      { id: 'hcp-calendar', kind: 'Upsell', area: 'moments', size: 'M', title: 'A year-round HCP calendar', useCase: ["Doctors' birthdays, festivals and CME event invitations, not just Doctors' Day"], why: 'INTAS sends HCP birthday wishes at 12M+ scale.', proof: ['cipla'] },
      { id: 'patients', kind: 'Cross-sell', area: 'support', size: 'M', title: 'Patient therapy explainers', useCase: ['Adherence and therapy explainers for patients, shared by doctors'], why: 'TrueFan cites +45% patient engagement in healthcare.', proof: ['godrej'] },
    ] },
  { id: 'intas', name: 'INTAS Pharmaceuticals', industry: 'Pharma', sector: 'health', status: 'Featured on truefan.ai',
    campaigns: [{ title: 'HCP birthday wishes', what: 'Personalised birthday wishes for healthcare professionals.', stats: ['12M+ HCP birthday wishes'], areas: ['moments', 'partners'], url: HOME, source: 'truefan.ai homepage' }] },
  { id: 'doctors-choice', name: "Doctor's Choice", industry: '', sector: 'other', status: 'Published case study',
    campaigns: [{ title: 'B2B festive greetings', what: 'Festive greetings for trade partners at Durga Puja, Diwali and New Year.', stats: ['50,543+ AI videos'], areas: ['moments', 'partners'], url: cs('case-study-doctors-choice-festive-campaign'), source: 'Case study' }] },
  {
    id: 'upgrad', name: 'upGrad', industry: 'Edtech', sector: 'education', status: 'Published case study',
    campaigns: [{ title: 'Multilingual lecture localisation', what: 'Lecture videos localised into 4 Indian languages with linguist-led QA.', stats: ['108 lecture videos', '4 languages', '3 days instead of weeks'], areas: ['localise'], url: cs('case-study-upgrad'), source: 'Case study' }],
    opps: [
      { id: 'catalogue', kind: 'Upsell', area: 'localise', size: 'L', title: 'Localise the wider course catalogue', useCase: ['Extend localisation from 108 lectures to whole programmes and new launches'], why: 'The pipeline proved 3-day turnarounds.', proof: ['upgrad'] },
      { id: 'learners', kind: 'Cross-sell', area: 'lifecycle', size: 'M', title: 'Learner nudges and course cross-sell', useCase: ['Personalised welcome, progress and completion videos', 'Next-programme recommendations at completion'], why: 'Lifecycle nudges lift completion and cross-sell.', proof: ['goibibo', 'dbs'] },
      { id: 'counsellors', kind: 'Cross-sell', area: 'acquisition', size: 'M', title: 'Counsellor-led lead nurture', useCase: ['Each counsellor introduces themselves to new leads by name'], why: 'ICICI Prudential used the same pattern for agents.', proof: ['icici-pru'] },
    ] },
  {
    id: 'urban-company', name: 'Urban Company', industry: 'Home services marketplace', sector: 'consumer-internet', status: 'Published case study',
    campaigns: [{ title: 'Year-end recognition from the COO', what: 'Personalised year-end videos from COO Varun Khaitan to service professionals, over WhatsApp and the partner app.', stats: ['9,559 videos'], areas: ['workforce', 'partners'], url: cs('case-study-urban-company'), source: 'Case study' }],
    opps: [
      { id: 'partner-onboarding', kind: 'Upsell', area: 'workforce', size: 'L', title: 'Vernacular onboarding and skills training for partners', useCase: ['Getting started on the partner app, in the partner\'s language', 'Service-quality and safety training by category', 'Earnings and incentive explainers'], why: 'Partners already watch personalised video in the partner app.', proof: ['urban-company', 'upgrad'] },
      { id: 'customers', kind: 'Cross-sell', area: 'moments', size: 'M', title: 'Customer festive and repeat-booking moments', useCase: ['Festive cleaning and beauty-season reminders personalised by past service'], why: 'Persona-based retail videos lifted repeat purchase for Home Centre.', proof: ['home-centre'] },
    ] },
  {
    id: 'amazon', name: 'Amazon', industry: 'E-commerce', sector: 'consumer-internet', status: 'Published case study',
    campaigns: [{ title: 'Sambhav event with Jaideep Ahlawat', what: 'Employees starred in personalised celebrity videos at the flagship event, with image and video personalisation.', stats: ['Employees as the face of the event'], areas: ['workforce'], url: cs('case-study-amazon'), source: 'Case study' }],
    opps: [
      { id: 'sellers', kind: 'Cross-sell', area: 'partners', size: 'L', title: 'Seller onboarding and growth videos', useCase: ['Vernacular onboarding for new sellers', 'Personalised growth tips and event invitations for sellers'], why: 'BharatPe runs the same merchant-lifecycle pattern with an AI avatar.', proof: ['bharatpe', 'zomato-awards'] },
      { id: 'associates', kind: 'Upsell', area: 'workforce', size: 'M', title: 'Associate onboarding and recognition', useCase: ['Welcome and safety videos for new associates in their language', 'Milestone recognition'], why: 'The workforce channel already worked at Sambhav.', proof: ['spicejet', 'urban-company'] },
    ] },
  { id: 'apna', name: 'apna', industry: 'Jobs platform', sector: 'consumer-internet', status: 'Featured on truefan.ai',
    campaigns: [{ title: 'Independence Day, then funnel and reactivation', what: 'A 10-minute shoot became personalised Independence Day videos, followed by top-of-funnel and reactivation videos.', stats: ['5L+ personalised videos'], areas: ['moments', 'acquisition', 'lifecycle'], url: HOME, source: 'truefan.ai homepage' }] },
  { id: 'samsonite', name: 'Samsonite', industry: 'Retail · travel goods', sector: 'retail', status: 'Published case study',
    campaigns: [{ title: 'Interactive WhatsApp gifting bot', what: "Users type a friend's name and destination into a WhatsApp bot built with Gupshup and instantly get a personalised gifting video.", stats: ['Instant, shareable videos'], areas: ['realtime', 'moments'], url: cs('case-study-samsonite'), source: 'Case study' }] },
  { id: 'bata', name: 'Bata', industry: 'Retail · footwear', sector: 'retail', status: 'Published case study',
    campaigns: [{ title: 'Kusha Kapila campaign, localised', what: 'Celebrity campaign films localised with AI dubbing and linguist QA, keeping the star\'s tone.', stats: ['6 languages'], areas: ['localise', 'acquisition'], url: cs('case-study-bata'), source: 'Case study' }] },
  { id: 'asahi', name: 'Asahi India Glass', industry: 'Manufacturing · glass', sector: 'auto-industrial', status: 'Published case study',
    campaigns: [{ title: 'Dealer birthday videos with Vidya Balan', what: 'Personalised celebrity birthday videos for dealers, delivered by the sales team.', stats: ['500 dealers'], areas: ['partners', 'moments'], url: cs('case-study-asahi-campaign'), source: 'Case study' }] },
  { id: 'dyson', name: 'Dyson', industry: 'Consumer electronics', sector: 'retail', status: 'Published case study',
    campaigns: [{ title: 'Trial-to-purchase nudges', what: 'Data captured on a microsite at product trial, then personalised video nudges sent on WhatsApp by in-store promoters. Also brand product-showcase videos.', stats: ['4.3L+ brand videos'], areas: ['lifecycle', 'support'], url: cs('case-study-dyson'), source: 'Case study' }] },
  { id: 'hamleys', name: 'Hamleys', industry: 'Retail · toys', sector: 'retail', status: 'Published case study',
    campaigns: [{ title: 'Christmas Santa videos', what: "Santa replied to each child's letter in a personalised video, with a store invitation.", stats: ['52,245 videos'], areas: ['moments'], url: cs('case-study-hamleys-christmas'), source: 'Case study' }] },
  { id: 'blackberrys', name: 'Blackberrys', industry: 'Retail · apparel', sector: 'retail', status: 'Published case study',
    campaigns: [{ title: 'Tech Pro launch with Ruturaj Gaikwad', what: 'Personalised launch videos sent on WhatsApp.', stats: ['1,00,000+ videos'], areas: ['acquisition'], url: cs('case-study-blackberry-tech-pro-launch'), source: 'Case study' }] },
  { id: 'jk-maxx', name: 'JK Maxx Paints', industry: 'Paints', sector: 'auto-industrial', status: 'Published case study',
    campaigns: [{ title: 'Diwali wishes with Jimmy Shergill', what: 'Personalised Diwali wishes for distributors and retailers.', stats: ['10,500+ videos'], areas: ['moments', 'partners'], url: cs('case-study-jk-max-paints-dowali-campaign'), source: 'Case study' }] },
  { id: 'style-baazar', name: 'Style Baazar', industry: 'Retail · value fashion', sector: 'retail', status: 'Published case study',
    campaigns: [
      { title: 'End of season sale', what: 'Nusrat Jahan and Yash Dasgupta in personalised videos, in Bengali.', stats: ['5,678 videos'], areas: ['acquisition', 'localise'], url: cs('case-study-style-baazar-end-of-season-sale'), source: 'Case study' },
      { title: 'Durga Puja', what: 'Mimi Chakraborty in personalised festive videos.', stats: ['5,789 videos'], areas: ['moments', 'localise'], url: cs('case-study-1-style-bazaar-durga-puja'), source: 'Case study' },
      { title: 'Diwali', what: 'Khesari Lal Yadav in Hindi and Bhojpuri.', stats: ['5,432 videos'], areas: ['moments', 'localise'], url: cs('case-study-style-bazaar-diwali'), source: 'Case study' },
    ] },
  { id: 'v-mart', name: 'V-Mart', industry: 'Retail · value fashion', sector: 'retail', status: 'Featured on truefan.ai',
    campaigns: [{ title: 'AI Diwali campaign', what: 'Image personalisation for an AI Diwali campaign.', stats: ['Image personalisation'], areas: ['moments'], url: HOME, source: 'truefan.ai homepage' }] },
  { id: 'home-centre', name: 'Home Centre', industry: 'Retail · home', sector: 'retail', status: 'Published case study',
    campaigns: [{ title: 'Persona videos with Ranveer Brar', what: 'Videos for repeat, top, loyalty and lapsed shoppers, personalised by name and language.', stats: ['4 shopper personas'], areas: ['lifecycle', 'localise'], url: cs('case-study-homecentre'), source: 'Case study' }] },
  { id: 'divine-solitaires', name: 'Divine Solitaires', industry: 'Jewellery', sector: 'retail', status: 'Published case study',
    campaigns: [{ title: 'Solitaire Festival store invites', what: 'Store-specific invitation videos for the Solitaire Festival.', stats: ['Hundreds of store-specific invites'], areas: ['acquisition'], url: cs('case-study-divine-solitaires'), source: 'Case study' }] },
  { id: 'kohler', name: 'Kohler', industry: 'Bath and kitchen', sector: 'auto-industrial', status: 'Published case study',
    campaigns: [{ title: 'Diwali leadership videos', what: 'Personalised Diwali videos from leadership for employees, architects, dealers and developers.', stats: ['4 audiences'], areas: ['moments', 'partners', 'workforce'], url: cs('case-study-kohler'), source: 'Case study' }] },
  { id: 'deltin', name: 'Deltin Royale', industry: 'Hospitality and gaming', sector: 'travel', status: 'Published case study',
    campaigns: [{ title: 'Diwali and the Andar Bahar Grand Event', year: '2024', what: 'Diwali videos for employees and high-value customers, with RSVPs for the Andar Bahar Grand Event.', stats: ['27,986 videos'], areas: ['moments', 'workforce', 'lifecycle'], url: cs('case-study-deltin-royale'), source: 'Case study' }] },
  { id: 'dainik-bhaskar', name: 'Dainik Bhaskar', industry: 'Media', sector: 'media', status: 'Published case study',
    campaigns: [{ title: 'Ek Ped Ek Zindagi thank-yous', what: 'Aamir Khan thanked each participant in a personalised video.', stats: ['50,000+ videos in 5 days', '3.2x participation'], areas: ['moments'], url: cs('case-study-dainik-bhaskar-ek-ped-ek-zindagi'), source: 'Case study' }] },
  { id: 'danube', name: 'Danube Properties', industry: 'Real estate · Dubai', sector: 'real-estate', status: 'Published case study',
    campaigns: [{ title: 'Tower launch with Shah Rukh Khan', what: 'Personalised Shah Rukh Khan videos for brokers and investors for a Dubai tower launch.', stats: ['10,000 videos'], areas: ['partners', 'acquisition'], url: cs('case-study-danube'), source: 'Case study' }] },
  { id: 'indomie', name: 'Indomie', industry: 'FMCG · Nigeria', sector: 'retail', status: 'Published case study',
    campaigns: [{ title: "Mother's Day", what: 'A WhatsApp-first personalised campaign, extended from 2 weeks to 2 months.', stats: ['67,382 videos'], areas: ['moments', 'realtime'], url: cs('case-study-indomie-mothers-day'), source: 'Case study' }] },
  { id: 'men-of-platinum', name: 'Men of Platinum', industry: 'Jewellery', sector: 'retail', status: 'Published case study',
    campaigns: [{ title: '#HonorThe7 for MS Dhoni', what: 'Fans created personalised tribute videos.', stats: ['1,755 videos'], areas: ['moments'], url: cs('case-study-men-of-platinum-honour-7-campaign'), source: 'Case study' }] },
  { id: 'elivaas', name: 'eLivaas', industry: 'Hospitality · villa stays', sector: 'travel', status: 'Featured on truefan.ai',
    campaigns: [{ title: 'Diwali greetings and welcome onboarding', what: 'Personalised Diwali greetings and welcome videos for first-time users.', stats: ['Diwali and onboarding'], areas: ['moments', 'lifecycle'], url: HOME, source: 'truefan.ai homepage' }] },
  { id: 'hp', name: 'HP', industry: 'Technology', sector: 'enterprise', status: 'Featured on truefan.ai',
    campaigns: [{ title: 'HP Elevate 2025 invitations', what: 'Personalised event invitations for HP Elevate 2025 in Mumbai.', stats: ['Event invitations'], areas: ['acquisition'], url: HOME, source: 'truefan.ai homepage' }] },
  { id: 'godrej', name: 'Godrej', industry: 'Consumer goods', sector: 'retail', status: 'Featured on truefan.ai',
    campaigns: [{ title: 'Mascot product explainer', what: 'A product explainer presented by a brand mascot.', stats: ['Product explainer'], areas: ['support'], url: HOME, source: 'truefan.ai homepage' }] },
  { id: 'pavilion-picks', name: 'Pavilion Picks', industry: '', sector: 'other', status: 'Featured on truefan.ai',
    campaigns: [{ title: 'Referral videos', what: 'Personalised referral videos.', stats: ['Referrals'], areas: ['acquisition'], url: HOME, source: 'truefan.ai homepage' }] },
];
export const ACC_MAP = new Map(ACCOUNTS.map(a => [a.id, a]));

/* ---------- Playbook opportunities for accounts without tailored ones ---------- */
type Tpl = Omit<Opp, 'id' | 'tailored' | 'kind' | 'area'>;
const BY_AREA: Record<Area, Partial<Record<Sector | 'any', Tpl>>> = {
  moments: {
    any: { size: 'M', title: 'Festive and celebration calendar', useCase: ['Personalised greetings for the year\'s big moments (Diwali, New Year, regional festivals) carrying an offer', 'Birthday and anniversary videos'], why: 'Moments campaigns are TrueFan\'s most proven play.', proof: ['zomato-md', 'hero', 'style-baazar'] },
    bfsi: { size: 'M', title: 'Birthday, anniversary and festive wishes', useCase: ['Customer birthday and account-anniversary wishes with the next best offer', 'Festive greetings in the customer\'s language'], why: 'TrueFan\'s BFSI playbook lists birthdays and anniversaries as retention levers.', proof: ['bfsi', 'hero'] },
  },
  lifecycle: {
    any: { size: 'M', title: 'Lifecycle and win-back nudges', useCase: ['Welcome, repeat-purchase and win-back videos by customer persona', 'Sent on WhatsApp with one script for each stage'], why: 'Persona and stage-based videos lifted repeat engagement for Home Centre, DBS and Goibibo.', proof: ['home-centre', 'dbs', 'goibibo'] },
    bfsi: { size: 'L', title: 'Milestone cross-sell and renewals', useCase: ['Top-up loans, premium cards and insurance add-ons at customer milestones', 'Renewal reminders: policies, FD rollover, SIP restart; dormant win-back'], why: 'TrueFan\'s BFSI playbook reports 15–25% cross-sell ratio and 20–35% retention.', proof: ['bfsi', 'dbs'] },
    travel: { size: 'M', title: 'Booking journey cross-sell', useCase: ['Pre-trip and post-trip videos that carry the next booking', 'Drop-off recovery on WhatsApp'], why: 'Goibibo lifted hotel bookings 7.5%.', proof: ['goibibo'] },
  },
  acquisition: {
    any: { size: 'M', title: 'Celebrity and UGC performance ads', useCase: ['Ad variants for each region, audience and product', 'Launch and store-invite videos'], why: 'TrueFan cites 63–71% higher CTR and 35–45% lower cost per lead.', proof: ['olyv', 'icici-pru', 'bata'] },
  },
  partners: {
    any: { size: 'M', title: 'Dealer, retailer and partner engagement', useCase: ['Festive and birthday videos for dealers and retailers, delivered by the sales team', 'Scheme launches and partner recognition'], why: 'Asahi, JK Maxx and Kohler run this for their channel.', proof: ['asahi', 'jk-maxx', 'kohler'] },
    health: { size: 'M', title: 'HCP engagement and event invites', useCase: ['Doctor birthday, festive and CME invitation videos'], why: 'TrueFan cites 4X doctor engagement in healthcare.', proof: ['cipla'] },
  },
  workforce: {
    any: { size: 'M', title: 'Employee and frontline enablement', useCase: ['New-joiner welcome videos from leadership', 'Training modules in regional languages', 'Recognition and milestone videos'], why: 'SpiceJet, Amazon and Urban Company already use TrueFan for their workforce.', proof: ['spicejet', 'urban-company', 'amazon'] },
    bfsi: { size: 'M', title: 'Agent and branch training', useCase: ['AI training modules for agents and branch staff', 'Sales kickoff and top-performer shout-outs'], why: 'TrueFan cites up to 70% lower training cost.', proof: ['bfsi', 'icici-pru'] },
  },
  support: {
    any: { size: 'S', title: 'Product and process explainers', useCase: ['Short explainers for top support questions and product features', 'Personalised to the customer\'s product or order'], why: 'Explainers reduce repeat support contacts.', proof: ['godrej', 'dyson'] },
  },
  localise: {
    any: { size: 'S', title: 'Localise hero content into regional languages', useCase: ['Dub and lip-sync existing ads and training into each market\'s language with linguist QA'], why: 'Bata and upGrad localised into 4–6 languages in days.', proof: ['bata', 'upgrad'] },
  },
  realtime: {
    any: { size: 'M', title: 'Real-time API and interactive bot', useCase: ['Generate each video on demand through the API, inside the app or on WhatsApp', 'An interactive bot where users personalise and share their own video'], why: 'Zomato\'s Mother\'s Day ran 3,50,000+ videos through the API; Samsonite ran a WhatsApp bot.', proof: ['zomato-md', 'samsonite', 'indomie'] },
  },
};
const ORDER: Record<Sector | 'any', Area[]> = {
  any: ['moments', 'lifecycle', 'workforce', 'partners', 'acquisition', 'localise', 'support', 'realtime'],
  bfsi: ['lifecycle', 'workforce', 'acquisition', 'moments', 'support', 'localise', 'partners', 'realtime'],
  'consumer-internet': ['moments', 'workforce', 'partners', 'support', 'lifecycle', 'realtime', 'localise', 'acquisition'],
  travel: ['lifecycle', 'moments', 'acquisition', 'workforce', 'localise', 'support', 'partners', 'realtime'],
  health: ['partners', 'workforce', 'support', 'moments', 'localise', 'lifecycle', 'acquisition', 'realtime'],
  retail: ['lifecycle', 'moments', 'localise', 'partners', 'workforce', 'realtime', 'acquisition', 'support'],
  'auto-industrial': ['partners', 'lifecycle', 'workforce', 'moments', 'localise', 'support', 'acquisition', 'realtime'],
  education: ['lifecycle', 'acquisition', 'localise', 'workforce', 'moments', 'support', 'partners', 'realtime'],
  enterprise: ['workforce', 'partners', 'acquisition', 'moments', 'localise', 'support', 'lifecycle', 'realtime'],
  media: ['lifecycle', 'moments', 'realtime', 'acquisition', 'localise', 'workforce', 'support', 'partners'],
  'real-estate': ['acquisition', 'partners', 'lifecycle', 'moments', 'localise', 'workforce', 'support', 'realtime'],
  other: ['moments', 'lifecycle', 'partners', 'workforce', 'acquisition', 'localise', 'support', 'realtime'],
};

/** Areas covered by published campaigns plus campaigns your team has logged. */
export function covered(a: Account, st?: AccountState) {
  const s = new Set<Area>();
  a.campaigns.forEach(c => c.areas.forEach(x => s.add(x)));
  (st?.logged || []).forEach(c => (c.areas || []).forEach(x => s.add(x as Area)));
  return s;
}

/** Tailored plays where we wrote them, otherwise plays from TrueFan's playbooks:
    one upsell on the strongest proven area and cross-sells on the first uncovered areas for the sector. */
export function oppsFor(a: Account, st?: AccountState): Opp[] {
  if (a.opps) return a.opps.map(o => ({ ...o, tailored: true }));
  const cov = covered(a, st), out: Opp[] = [];
  const pick = (area: Area) => BY_AREA[area][a.sector] || BY_AREA[area].any!;
  const top = a.campaigns.flatMap(c => c.areas)[0];
  if (top) {
    const t = pick(top), last = a.campaigns[a.campaigns.length - 1];
    out.push({ id: 'repeat-' + top, kind: 'Upsell', area: top, tailored: false, size: 'M', title: `Repeat and scale: ${t.title.toLowerCase()}`,
      useCase: [`Turn "${last.title}" into a recurring programme rather than a one-off`, ...t.useCase.slice(0, 2)], why: `${a.name} has already run ${AREA_NAME[top].toLowerCase()} with TrueFan, so the creative and data setup can be reused.`, proof: t.proof });
  }
  for (const area of ORDER[a.sector] || ORDER.any) {
    if (out.length >= 4) break;
    if (cov.has(area)) continue;
    out.push({ ...pick(area), id: area, kind: 'Cross-sell', area, tailored: false });
  }
  return out;
}

/* ---------- Value and health ---------- */
/** Opportunity value inside the configured deal band (₹10–15 L by default). */
export const oppValue = (o: Pick<Opp, 'size'>, S: Settings) => o.size === 'S' ? +S.dealMin : o.size === 'L' ? +S.dealMax : Math.round((+S.dealMin + +S.dealMax) / 2);

export const SENTIMENTS = ['Positive', 'Neutral', 'At risk'];
const dayMs = 864e5;
const ago = (iso?: string) => iso ? Math.floor((Date.now() - new Date(iso).getTime()) / dayMs) : null;

/** Health = public evidence (up to 50) + your team's inputs (up to 50). This is not product-usage telemetry. */
export function health(a: Account, st: AccountState | undefined, openDeals: number) {
  const n = a.campaigns.length + (st?.logged?.length || 0), br = covered(a, st).size;
  const evidence = Math.min(4, n) * 8 + Math.min(3, br) * 6;
  const s = st?.sentiment || '';
  const sent = s === 'Positive' ? 25 : s === 'Neutral' ? 15 : s === 'At risk' ? 0 : 10;
  const d = ago(st?.lastContact);
  const contact = d === null ? 5 : d <= 30 ? 25 : d <= 90 ? 15 : 5;
  const score = evidence + sent + contact;
  const band = s === 'At risk' ? 'At risk' : !s && d === null ? 'No input yet' : score < 45 ? 'At risk' : score >= 70 ? 'Healthy' : 'Watch';
  const ren = st?.renewal ? Math.ceil((new Date(st.renewal).getTime() - Date.now()) / dayMs) : null;
  const flags: string[] = [];
  if (!s) flags.push('No sentiment logged');
  if (d === null) flags.push('No contact logged');
  else if (d > 90) flags.push(`No contact for ${d} days`);
  if (ren !== null && ren >= 0 && ren <= 60) flags.push(`Renewal in ${ren} days`);
  if (ren !== null && ren < 0) flags.push('Renewal date has passed');
  if (!openDeals && n) flags.push('No open expansion deal');
  return { score, band, flags, parts: [['Campaigns on record', Math.min(4, n) * 8, 32], ['Solution areas used', Math.min(3, br) * 6, 18], ['Team sentiment', sent, 25], ['Recency of contact', contact, 25]] as [string, number, number][], needsInput: !s || d === null };
}

/** A pipeline deal for an opportunity. Contacts are left empty: add the real people. */
export function oppDeal(a: Account, o: Opp, S: Settings, owner: string, id: string, code: string): Deal {
  const at = new Date().toISOString(), next = new Date(Date.now() + 3 * dayMs).toISOString().slice(0, 10);
  const proof = o.proof.map(k => REF[k]).filter(Boolean).map(r => `- ${r[0]}: ${r[1]}`).join('\n');
  return {
    id, code, company: a.name, industry: a.industry, channel: 'Account expansion', receivedAt: at, stage: 'Qualified',
    subject: `${o.kind}: ${o.title}`, accountId: a.id, oppId: o.id, from: { name: '' }, stakeholders: [], useCases: [o.title], cases: [], deployment: 'Not stated', systems: [],
    body: `${o.kind} opportunity for ${a.name}: ${AREA_NAME[o.area]}.\n\nUse case:\n${o.useCase.map(u => '- ' + u).join('\n')}\n\nWhy: ${o.why}\n\nProof to share:\n${proof}`,
    amount: oppValue(o, S), ae: owner, nextStep: 'Book an account review with the client team and confirm the use case', nextDate: next, cadenceDays: 7,
    notes: 'Created from Accounts and health. Add the real stakeholders before outreach.', touches: [], updatedAt: at,
  };
}

/* ---------- Starter pipeline ---------- */
/** Which plays go into the pipeline on a fresh database: the plays written for key accounts.
    They start as Qualified suggestions: nothing here claims a conversation has happened. */
const STARTER: [string, string][] = [
  ['zomato', 'delivery-partners'], ['zomato', 'calendar'], ['zomato', 'restaurant-app'], ['hdfc-bank', 'milestones'], ['hdfc-bank', 'branch-training'],
  ['bajaj-finserv', 'scale-crosssell'], ['shriram', 'renewals'], ['goibibo', 'more-crosssell'], ['spicejet', 'crew-training'], ['hero-motocorp', 'service'],
  ['cipla', 'field-force'], ['upgrad', 'catalogue'], ['urban-company', 'partner-onboarding'], ['amazon', 'sellers'],
];
const AE_BY: Partial<Record<Sector, string>> = { bfsi: 'Arjun', health: 'Meera', education: 'Meera' };
const SE_BY: Record<Area, string> = { moments: 'Ishita', lifecycle: 'Karan', acquisition: 'Ishita', partners: 'Karan', workforce: 'Vivek', support: 'Aditya', localise: 'Vivek', realtime: 'Aditya' };
export const starterId = (acc: string, opp: string) => `x-${acc}-${opp}`;
export function starterPipeline(S: Settings): Deal[] {
  return STARTER.flatMap(([acc, opp], i) => {
    const a = ACC_MAP.get(acc), o = a && oppsFor(a).find(x => x.id === opp);
    if (!a || !o) return [];
    const d = oppDeal(a, o, S, AE_BY[a.sector] || 'Riya', starterId(acc, opp), 'TF-' + String(2001 + i));
    const at = new Date(Date.now() - (i % 7) * dayMs).toISOString();
    return [{ ...d, fde: a.sector === 'health' ? 'Sana' : SE_BY[o.area], receivedAt: at, firstReplyAt: at, lastTouchAt: at, stageAt: at,
      nextDate: new Date(Date.now() + ((i % 9) + 1) * dayMs).toISOString().slice(0, 10),
      notes: 'Suggested play from Accounts and health, added when the desk was set up. Qualify it with the account team and add the real stakeholders.' }];
  });
}
