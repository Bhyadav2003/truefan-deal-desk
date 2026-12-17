/* Firecrawl enrichment through Alexandria data providers.
   Endpoint (docs.firecrawl.dev/features/alexandria): POST https://api.firecrawl.dev/v2/scrape with an
   `alexandria` body of {provider, capability, options} calls instead of a url. Each call uses credits.
   - Company: thecompaniesapi / companies/enrich {domain}: headcount, industry, locations (1 credit on a match).
   - People:  fullenrich / people/lookup {person_name, company_domain}: current employment and headline. */
import { env } from './env';
import type { Deal } from '../shared/types';

export const firecrawlReady = () => !!env.firecrawlKey;
const ENDPOINT = 'https://api.firecrawl.dev/v2/scrape';

export async function enrich(d: Deal): Promise<{ raw: string; calls: number }> {
  if (!firecrawlReady()) throw Object.assign(new Error('Firecrawl is not configured. Set FIRECRAWL_API_KEY.'), { status: 503 });
  const domain = (d.domain || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
  if (!domain) throw Object.assign(new Error('Add the company domain first.'), { status: 400 });
  const people = (d.stakeholders || []).filter(p => p.name).slice(0, 9);
  const calls = [
    { provider: 'thecompaniesapi', capability: 'companies/enrich', options: { domain } },
    ...people.map(p => ({ provider: 'fullenrich', capability: 'people/lookup', options: { person_name: p.name, company_domain: domain } })),
  ];
  const r = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.firecrawlKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ alexandria: calls }),
    signal: AbortSignal.timeout(90_000),
  });
  const text = await r.text();
  if (!r.ok) {
    let msg = text.slice(0, 300);
    try { const j = JSON.parse(text); msg = j.error || j.message || msg; } catch { /* keep text */ }
    throw Object.assign(new Error(`Firecrawl returned ${r.status}: ${msg}`), { status: r.status === 401 || r.status === 402 ? r.status : 502 });
  }
  let payload: unknown = text;
  try {
    const j = JSON.parse(text);
    const results = j?.data?.alexandria ?? j?.alexandria ?? j?.data ?? j;
    // Label each result with who it was about, so Claude can match people.
    payload = Array.isArray(results)
      ? results.map((x: unknown, i: number) => ({ asked: i === 0 ? { company: domain } : { person: people[i - 1]?.name, email: people[i - 1]?.email }, result: x }))
      : results;
  } catch { /* not JSON: pass the text through */ }
  return { raw: JSON.stringify(payload).slice(0, 24000), calls: calls.length };
}
