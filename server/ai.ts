/* Claude calls, server-side only. The API key never reaches the browser. */
import Anthropic from '@anthropic-ai/sdk';
import { env } from './env';

let client: Anthropic | null = null;
export const aiReady = () => !!env.anthropicKey;
const getClient = () => (client ??= new Anthropic({ apiKey: env.anthropicKey }));

/* Server-side refusal fallback: if the model declines, the API re-runs the request on Anthropic's
   recommended fallback model inside the same call. Turn off with ANTHROPIC_FALLBACKS=off. */
const FALLBACK_MODELS = /^claude-(sonnet-5-5|opus-5-5|opus-5|fable-5-[12])$/;
function baseParams(prompt: string, maxTokens: number) {
  const useFallback = env.fallbacks && FALLBACK_MODELS.test(env.model);
  return {
    model: env.model,
    max_tokens: maxTokens,
    messages: [{ role: 'user' as const, content: prompt }],
    ...(useFallback ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
  };
}

export class AiError extends Error { constructor(public status: number, message: string) { super(message); } }

function explain(err: unknown): AiError {
  if (err instanceof AiError) return err;
  if (err instanceof Anthropic.AuthenticationError) return new AiError(502, 'Claude rejected the API key. Check ANTHROPIC_API_KEY.');
  if (err instanceof Anthropic.PermissionDeniedError) return new AiError(502, 'This API key cannot use that model. Check ANTHROPIC_MODEL.');
  if (err instanceof Anthropic.NotFoundError) return new AiError(502, `Model not found: ${env.model}. Check ANTHROPIC_MODEL.`);
  if (err instanceof Anthropic.RateLimitError) return new AiError(429, 'Claude is busy. Try again shortly.');
  if (err instanceof Anthropic.BadRequestError) return new AiError(502, 'Claude could not finish: ' + err.message);
  if (err instanceof Anthropic.APIError) return new AiError(502, `Claude API error ${err.status ?? ''}: ${err.message}`);
  return new AiError(500, 'Claude could not finish: ' + (err instanceof Error ? err.message : String(err)));
}

/** Text of the final answer. If a fallback model took over, only its text counts. */
function textOf(msg: { content: { type: string }[] }) {
  const blocks = msg.content as { type: string; text?: string }[];
  let start = 0;
  blocks.forEach((b, i) => { if (b.type === 'fallback') start = i + 1; });
  return blocks.slice(start).filter(b => b.type === 'text').map(b => b.text || '').join('');
}

/** One-shot call that returns the reply text (used for JSON extraction). */
export async function complete(prompt: string, maxTokens = 8000): Promise<string> {
  if (!aiReady()) throw new AiError(503, 'Claude is not configured. Set ANTHROPIC_API_KEY.');
  try {
    const stream = getClient().beta.messages.stream(baseParams(prompt, maxTokens));
    const msg = await stream.finalMessage();
    if (msg.stop_reason === 'refusal') throw new AiError(422, 'Claude declined this request.');
    return textOf(msg);
  } catch (err) { throw explain(err); }
}

/** Streaming call: onText gets the text so far, the promise resolves with the full text. */
export async function streamText(prompt: string, onText: (full: string) => void, signal?: AbortSignal, maxTokens = 8000): Promise<string> {
  if (!aiReady()) throw new AiError(503, 'Claude is not configured. Set ANTHROPIC_API_KEY.');
  try {
    const stream = getClient().beta.messages.stream(baseParams(prompt, maxTokens), { signal });
    let full = '';
    stream.on('streamEvent', ev => {
      // A fallback model took over mid-stream: start the text again.
      if (ev.type === 'content_block_start' && (ev.content_block as { type: string }).type === 'fallback') { full = ''; onText(full); }
    });
    stream.on('text', delta => { full += delta; onText(full); });
    const msg = await stream.finalMessage();
    if (msg.stop_reason === 'refusal') throw new AiError(422, 'Claude declined this request.');
    return textOf(msg) || full;
  } catch (err) { throw explain(err); }
}
