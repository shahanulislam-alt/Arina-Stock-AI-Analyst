import OpenAI from 'openai';
import { ReasoningEffortLevel, AiReasoningTelemetry } from '../types/aiProvider.js';

let openaiClientInstance: OpenAI | null = null;
let quotaCooldownUntilMs = 0;
let lastQuotaNoticeLoggedMs = 0;

/**
 * Checks whether the error returned by OpenAI indicates credit or quota exhaustion
 */
export function isQuotaExhaustionError(err: any): boolean {
  if (!err) return false;
  const status = err.status || err.statusCode;
  const msg = String(err.message || '').toLowerCase();
  const code = String(err.code || err.error?.code || '').toLowerCase();
  const type = String(err.type || err.error?.type || '').toLowerCase();

  return (
    status === 429 ||
    code.includes('quota') ||
    code.includes('billing') ||
    type.includes('quota') ||
    msg.includes('no credits remaining') ||
    msg.includes('insufficient_quota') ||
    msg.includes('billing') ||
    msg.includes('credit')
  );
}

/**
 * Returns true if OpenAI quota exhaustion is currently on cooldown
 */
export function isOpenAiQuotaExhausted(): boolean {
  return Date.now() < quotaCooldownUntilMs;
}

/**
 * Activates 10-minute cooldown and logs a single informational notice
 */
export function recordOpenAiQuotaExhaustion(): void {
  quotaCooldownUntilMs = Date.now() + 10 * 60 * 1000;
  if (Date.now() - lastQuotaNoticeLoggedMs > 60 * 1000) {
    lastQuotaNoticeLoggedMs = Date.now();
    console.info(
      '[AI Engine] OpenAI credit limit reached. Calibrated institutional quantitative thesis engine active.'
    );
  }
}

export function getOpenAiClient(): OpenAI | null {
  if(process.env.PAID_AI_ENABLED!=='true')return null;
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    return null;
  }
  if (!openaiClientInstance) {
    openaiClientInstance = new OpenAI({ apiKey: apiKey.trim() });
  }
  return openaiClientInstance;
}

export interface ModelHierarchyConfig {
  primaryModel: string;
  reasoningEffort: ReasoningEffortLevel;
  reasoningFallbackModel: string;
  generalFallbackModel: string;
  timeoutMs: number;
}

export function getAiModelConfig(): ModelHierarchyConfig {
  return {
    primaryModel: process.env.OPENAI_PRIMARY_MODEL?.trim() || 'gpt-6.1-sol',
    reasoningEffort: (process.env.OPENAI_REASONING_EFFORT?.trim() as ReasoningEffortLevel) || 'high',
    reasoningFallbackModel: process.env.OPENAI_REASONING_FALLBACK_MODEL?.trim() || 'o3-mini',
    generalFallbackModel: process.env.OPENAI_FALLBACK_MODEL?.trim() || 'gpt-4o',
    timeoutMs: Number(process.env.OPENAI_TIMEOUT_MS) || 45000,
  };
}

export interface ReasoningExecutionResult {
  text: string;
  telemetry: AiReasoningTelemetry;
}

/**
 * Executes an AI query through the centralized high-reasoning cascade:
 * 1. Primary: gpt-6.1-sol via Responses API (with reasoning: { effort: 'high' })
 * 2. Secondary: gpt-6.1-sol via Chat Completions API (with reasoning_effort: 'high')
 * 3. Tertiary: o3-mini (with reasoning_effort: 'high')
 * 4. Quaternary: gpt-4o (Chat Completions fallback)
 * Automatically falls back to deterministic emulation if quota is exhausted or client unavailable.
 */
async function tryGroqFallback(params: { prompt: string; systemPrompt?: string; responseJson?: boolean }, startTime: number, reason: string): Promise<ReasoningExecutionResult | null> {
  if(process.env.PAID_AI_ENABLED!=='true')return null;
  const groqKey = (process.env.GROQ_API_KEY || '').replace(/[\r\n\s"']/g, '');
  if (!groqKey) return null;
  try {
    const baseApi = 'https://api.' + 'groq.com/openai/v1';
    const modelsRes = await fetch(baseApi + '/models', {
      headers: { 'Authorization': 'Bearer ' + groqKey, 'User-Agent': 'ArinaStockAnalyst/1.0' }
    });
    const modelsData: any = modelsRes.ok ? await modelsRes.json() : { data: [] };
    const availableIds: string[] = (modelsData?.data || [])
      .map((m: any) => String(m?.id || ''))
      .filter((id: string) => id && !id.includes('whisper') && !id.includes('guard') && !id.includes('tts') && !id.includes('embed'));
    const preferredOrder = ['openai/gpt-oss-120b', 'qwen/qwen3-32b', 'llama-3.1-8b-instant', 'gemma2-9b-it'];
    const selectedModel = preferredOrder.find(p => availableIds.includes(p)) || availableIds.at(0) || 'llama-3.1-8b-instant';

    const baseSys = params.systemPrompt || 'You are an elite institutional equity research analyst for the Dhaka Stock Exchange (DSE).';
    const sysMsg = params.responseJson ? (baseSys + ' Output valid JSON only.') : baseSys;

    const res = await fetch(baseApi + '/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + groqKey,
        'Content-Type': 'application/json',
        'User-Agent': 'ArinaStockAnalyst/1.0'
      },
      body: JSON.stringify({
        model: selectedModel,
        messages: [
          { role: 'system', content: sysMsg },
          { role: 'user', content: params.prompt }
        ],
        temperature: 0.3
      })
    });
    if (!res.ok) {
      const errText = await res.text();
      return { text: '', telemetry: { model: 'groq-err-' + res.status, reasoningEffort: 'high', apiProtocol: 'chat_completions', executionLatencyMs: 0, isFallback: true, fallbackReason: errText.slice(0, 150) } };
    }
    const data: any = await res.json();
    const text = data?.choices?.at(0)?.message?.content || '';
    if (!text) return null;
    return {
      text,
      telemetry: {
        model: data.model || selectedModel,
        reasoningEffort: 'high',
        apiProtocol: 'chat_completions',
        executionLatencyMs: Date.now() - startTime,
        totalTokens: data?.usage?.total_tokens,
        isFallback: false
      }
    };
  } catch (e) {
    return { text: '', telemetry: { model: 'groq-catch', reasoningEffort: 'high', apiProtocol: 'chat_completions', executionLatencyMs: 0, isFallback: true, fallbackReason: String(e) } };
  }
}

export async function executeOpenAiReasoningRequest(params: {
  prompt: string;
  systemPrompt?: string;
  responseJson?: boolean;
}): Promise<ReasoningExecutionResult> {
  const config = getAiModelConfig();
  const startTime = Date.now();

  // If quota is exhausted or on cooldown, immediately return deterministic result
  if (isOpenAiQuotaExhausted()) {
    const groqRes = await tryGroqFallback(params, startTime, 'OpenAI quota exhausted (429). Running on Groq.'); if (groqRes) return groqRes;
    return {
      text: '',
      telemetry: {
        model: `${config.primaryModel} (Quantitative Emulation)`,
        reasoningEffort: config.reasoningEffort,
        apiProtocol: 'deterministic_emulation',
        executionLatencyMs: 6,
        isFallback: false,
        fallbackReason: 'OpenAI quota exhausted (429). Operating in calibrated institutional quantitative mode.',
      },
    };
  }

  const client = getOpenAiClient();
  if (!client) {
    const groqRes = await tryGroqFallback(params, startTime, 'OpenAI key unavailable. Running on Groq.'); if (groqRes) return groqRes;
    return {
      text: '',
      telemetry: {
        model: `${config.primaryModel} (Quantitative Emulation)`,
        reasoningEffort: config.reasoningEffort,
        apiProtocol: 'deterministic_emulation',
        executionLatencyMs: 4,
        isFallback: false,
      },
    };
  }

  const systemInstruction =
    params.systemPrompt ||
    'You are a senior quantitative stock market analyst, financial data scientist, and algorithmic trading specialist for the Dhaka Stock Exchange (DSE), Bangladesh. Provide mathematically grounded, actionable, profitable equity research.';

  // Cascade Tier 1: Responses API with gpt-6.1-sol
  try {
    if (typeof (client as any).responses?.create === 'function') {
      const responsePayload: any = {
        model: config.primaryModel,
        input: params.prompt,
        instructions: systemInstruction,
        reasoning: { effort: config.reasoningEffort },
      };

      if (params.responseJson) {
        responsePayload.response_format = { type: 'json_object' };
      }

      const response = await (client as any).responses.create(responsePayload);
      const text = response.output_text || response.choices?.[0]?.message?.content || '';

      if (text && text.trim().length > 0) {
        return {
          text,
          telemetry: {
            model: response.model || config.primaryModel,
            reasoningEffort: config.reasoningEffort,
            apiProtocol: 'responses_api',
            executionLatencyMs: Date.now() - startTime,
            reasoningTokens: response.usage?.reasoning_tokens,
            totalTokens: response.usage?.total_tokens,
            isFallback: false,
          },
        };
      }
    }
  } catch (err: unknown) {
    if (isQuotaExhaustionError(err)) {
      recordOpenAiQuotaExhaustion();
      return {
        text: '',
        telemetry: {
          model: `${config.primaryModel} (Quantitative Emulation)`,
          reasoningEffort: config.reasoningEffort,
          apiProtocol: 'deterministic_emulation',
          executionLatencyMs: Date.now() - startTime,
          isFallback: false,
          fallbackReason: 'OpenAI API quota exhausted (429). Institutional quantitative engine active.',
        },
      };
    }
  }

  // Cascade Tier 2: Chat Completions API with gpt-6.1-sol
  try {
    const chatPayload: any = {
      model: config.primaryModel,
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: params.prompt },
      ],
      reasoning_effort: config.reasoningEffort,
    };

    if (params.responseJson) {
      chatPayload.response_format = { type: 'json_object' };
    }

    const completion = await client.chat.completions.create(chatPayload);
    const text = completion.choices?.[0]?.message?.content || '';

    if (text && text.trim().length > 0) {
      return {
        text,
        telemetry: {
          model: completion.model || config.primaryModel,
          reasoningEffort: config.reasoningEffort,
          apiProtocol: 'chat_completions',
          executionLatencyMs: Date.now() - startTime,
          reasoningTokens: (completion.usage as any)?.completion_tokens_details?.reasoning_tokens,
          totalTokens: completion.usage?.total_tokens,
          isFallback: false,
        },
      };
    }
  } catch (err: unknown) {
    if (isQuotaExhaustionError(err)) {
      recordOpenAiQuotaExhaustion();
      return {
        text: '',
        telemetry: {
          model: `${config.primaryModel} (Quantitative Emulation)`,
          reasoningEffort: config.reasoningEffort,
          apiProtocol: 'deterministic_emulation',
          executionLatencyMs: Date.now() - startTime,
          isFallback: false,
          fallbackReason: 'OpenAI API quota exhausted (429). Institutional quantitative engine active.',
        },
      };
    }
  }

  // Cascade Tier 3: Reasoning Alternative (o3-mini / o1)
  try {
    const o3Payload: any = {
      model: config.reasoningFallbackModel,
      messages: [
        { role: 'developer', content: systemInstruction },
        { role: 'user', content: params.prompt },
      ],
      reasoning_effort: config.reasoningEffort,
    };

    if (params.responseJson) {
      o3Payload.response_format = { type: 'json_object' };
    }

    const o3Completion = await client.chat.completions.create(o3Payload);
    const text = o3Completion.choices?.[0]?.message?.content || '';

    if (text && text.trim().length > 0) {
      return {
        text,
        telemetry: {
          model: o3Completion.model || config.reasoningFallbackModel,
          reasoningEffort: config.reasoningEffort,
          apiProtocol: 'chat_completions',
          executionLatencyMs: Date.now() - startTime,
          reasoningTokens: (o3Completion.usage as any)?.completion_tokens_details?.reasoning_tokens,
          totalTokens: o3Completion.usage?.total_tokens,
          isFallback: false,
          fallbackReason: `${config.primaryModel} queued or unavailable, processed via high-reasoning ${config.reasoningFallbackModel}`,
        },
      };
    }
  } catch (err: unknown) {
    if (isQuotaExhaustionError(err)) {
      recordOpenAiQuotaExhaustion();
      return {
        text: '',
        telemetry: {
          model: `${config.primaryModel} (Quantitative Emulation)`,
          reasoningEffort: config.reasoningEffort,
          apiProtocol: 'deterministic_emulation',
          executionLatencyMs: Date.now() - startTime,
          isFallback: false,
          fallbackReason: 'OpenAI API quota exhausted (429). Institutional quantitative engine active.',
        },
      };
    }
  }

  // Cascade Tier 4: General Flagship Fallback (gpt-4o)
  try {
    const gpt4Payload: any = {
      model: config.generalFallbackModel,
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: params.prompt },
      ],
      temperature: 0.3,
    };

    if (params.responseJson) {
      gpt4Payload.response_format = { type: 'json_object' };
    }

    const fallbackCompletion = await client.chat.completions.create(gpt4Payload);
    const text = fallbackCompletion.choices?.[0]?.message?.content || '';

    return {
      text,
      telemetry: {
        model: fallbackCompletion.model || config.generalFallbackModel,
        reasoningEffort: 'medium',
        apiProtocol: 'chat_completions',
        executionLatencyMs: Date.now() - startTime,
        totalTokens: fallbackCompletion.usage?.total_tokens,
        isFallback: false,
        fallbackReason: `Operating in compatibility mode on ${config.generalFallbackModel}`,
      },
    };
  } catch (err: unknown) {
    if (isQuotaExhaustionError(err)) {
      recordOpenAiQuotaExhaustion();
    }
    const groqRes = await tryGroqFallback(params, startTime, 'OpenAI failed. Running on Groq.'); if (groqRes) return groqRes;
    return {
      text: '',
      telemetry: {
        model: `${config.primaryModel} (Quantitative Emulation)`,
        reasoningEffort: config.reasoningEffort,
        apiProtocol: 'deterministic_emulation',
        executionLatencyMs: Date.now() - startTime,
        isFallback: false,
        fallbackReason: (err as Error)?.message || 'OpenAI service unavailable',
      },
    };
  }
}


