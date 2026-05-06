import { z } from 'zod';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ParsedPlanItem, ParsedPlanResponse } from '../types/plan';
import { useSettingsStore } from '../stores/settingsStore';

const REQUEST_TIMEOUT_MS = 25000;
const PARSE_CACHE_KEY = 'ai-plan-importer-parse-cache-v3';
const MAX_PARSE_CACHE_ITEMS = 30;
const DEFAULT_DEEPSEEK_BASE_URL = 'https://api.deepseek.com';

const systemPrompt =
  '你是计划解析器，只输出 JSON：{"items":[],"warnings":[]}。type 只用 calendar_event/task/habit。明确时间段=calendar_event；截止时间=task；重复执行=habit。字段：title,description,start_at,end_at,due_at,recurrence_rule,reminder_minutes_before,confidence,needs_confirmation,reason。相对日期基于 currentDate，时区用 timezone。不要编造日期；模糊时间 needs_confirmation=true。事件默认 1 小时，习惯默认 30 分钟，任务不设 end_at。RRULE 用 RFC5545。下周一到周五/本周一到周五/连续5天是有限重复，如 FREQ=DAILY;COUNT=5；只有明确“每周/长期/以后每周”才用无限每周重复。';

const ParsedPlanResponseSchema = z.object({
  items: z.array(
    z.object({
      type: z.enum(['calendar_event', 'task', 'habit']),
      title: z.string(),
      description: z.string().nullable().optional(),
      start_at: z.string().nullable().optional(),
      end_at: z.string().nullable().optional(),
      due_at: z.string().nullable().optional(),
      recurrence_rule: z.string().nullable().optional(),
      reminder_minutes_before: z.number().nullable().optional(),
      confidence: z.number().min(0).max(1),
      needs_confirmation: z.boolean(),
      reason: z.string().nullable().optional(),
    }),
  ),
  warnings: z.array(z.string()),
});

type WeekKind = 'current' | 'next';

const WEEKDAY_INDEX: Record<string, number> = {
  日: 0,
  天: 0,
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
};

const WEEKDAY_RRULE: Record<number, string> = {
  0: 'SU',
  1: 'MO',
  2: 'TU',
  3: 'WE',
  4: 'TH',
  5: 'FR',
  6: 'SA',
};

const parseMemoryCache = new Map<string, ParsedPlanResponse>();

export async function parsePlan(text: string): Promise<ParsedPlanResponse> {
  const trimmed = text.trim();
  const currentDate = localDateKey();
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai';
  const settings = useSettingsStore.getState();
  const cacheKey = createParseCacheKey(trimmed, currentDate);

  const memoryCached = parseMemoryCache.get(cacheKey);
  if (memoryCached) return cloneParsedResponse(memoryCached);

  const fastParsed = tryFastLocalParse(trimmed, currentDate);
  if (fastParsed) return rememberParsedResponse(cacheKey, fastParsed);

  const cached = await readCachedParse(cacheKey);
  if (cached) return cached;

  const deepseekApiKey = settings.deepseekApiKey.trim();
  const deepseekModel = settings.deepseekModel.trim() || 'deepseek-v4-pro';
  const deepseekBaseUrl = settings.deepseekBaseUrl.trim() || DEFAULT_DEEPSEEK_BASE_URL;
  if (deepseekApiKey) {
    return rememberParsedResponse(cacheKey, normalizeParsedResponse(await callDeepSeekDirect({ apiKey: deepseekApiKey, model: deepseekModel, baseUrl: deepseekBaseUrl, text: trimmed, timezone, currentDate }), trimmed));
  }

  throw new Error('请先在设置中填写 DeepSeek API Key。');
}

async function callDeepSeekDirect({ apiKey, model, baseUrl, text, timezone, currentDate }: { apiKey: string; model: string; baseUrl: string; text: string; timezone: string; currentDate: string }) {
  const response = await fetchWithTimeout(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `currentDate=${currentDate}\ntimezone=${timezone}\ntext=${text}` },
      ],
      response_format: { type: 'json_object' },
      temperature: 0,
      max_tokens: 900,
    }),
  });

  const raw = await readResponseJson(response);
  if (!response.ok) {
    throw new Error(raw?.error?.message || 'DeepSeek 解析失败，请检查 API Key 或模型名称。');
  }

  const outputText = raw?.choices?.[0]?.message?.content;
  if (typeof outputText !== 'string' || !outputText.trim()) {
    throw new Error('DeepSeek 没有返回可解析的内容。');
  }

  return normalizeModelResult(parseJsonText(outputText));
}

async function readResponseJson(response: Response) {
  const body = await response.text();
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

function parseJsonText(outputText: string) {
  const trimmed = outputText.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const body = fenced?.[1]?.trim() || trimmed.slice(trimmed.indexOf('{'), trimmed.lastIndexOf('}') + 1);
  return JSON.parse(body || trimmed);
}

function normalizeModelResult(result: unknown): ParsedPlanResponse {
  if (!result || typeof result !== 'object') {
    throw new Error('DeepSeek 返回格式不是对象。');
  }

  const record = result as Record<string, unknown>;
  const rawItems = Array.isArray(record.items) ? record.items : [];
  const items = rawItems
    .map((rawItem) => {
      const item = rawItem && typeof rawItem === 'object' ? (rawItem as Record<string, unknown>) : {};
      return {
        type: normalizeItemType(item.type),
        title: String(item.title || '').trim(),
        description: nullableString(item.description),
        start_at: nullableString(item.start_at),
        end_at: nullableString(item.end_at),
        due_at: nullableString(item.due_at),
        recurrence_rule: nullableString(item.recurrence_rule),
        reminder_minutes_before: nullableNumber(item.reminder_minutes_before, 10),
        confidence: clampConfidence(item.confidence),
        needs_confirmation: Boolean(item.needs_confirmation),
        reason: nullableString(item.reason),
      };
    })
    .filter((item) => item.title);

  const warnings = Array.isArray(record.warnings) ? record.warnings.map(String) : [];
  return ParsedPlanResponseSchema.parse({ items, warnings });
}

function normalizeItemType(type: unknown) {
  const value = String(type || '').trim();
  if (value === 'calendar_event' || value === 'task' || value === 'habit') return value;
  if (value === 'event' || value === 'calendar') return 'calendar_event';
  return 'task';
}

function nullableString(value: unknown) {
  return value === undefined || value === null || value === '' ? null : String(value);
}

function nullableNumber(value: unknown, fallback: number) {
  if (value === undefined || value === null || value === '') return fallback;
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function clampConfidence(value: unknown) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0.7;
  return Math.max(0, Math.min(1, number));
}

async function fetchWithTimeout(url: string, init: RequestInit) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('AI 解析超时。可以先用更短的句子，或换更快的模型。');
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

type CachedParseItem = {
  key: string;
  response: ParsedPlanResponse;
  createdAt: number;
};

function createParseCacheKey(text: string, currentDate: string) {
  return `${currentDate}:${text.replace(/\s+/g, ' ').trim()}`;
}

function cloneParsedResponse(response: ParsedPlanResponse) {
  return ParsedPlanResponseSchema.parse(JSON.parse(JSON.stringify(response)));
}

function rememberParsedResponse(cacheKey: string, response: ParsedPlanResponse) {
  const parsed = cloneParsedResponse(response);
  parseMemoryCache.set(cacheKey, parsed);
  void writeCachedParse(cacheKey, parsed);
  return cloneParsedResponse(parsed);
}

async function readCachedParse(cacheKey: string) {
  try {
    const items = await readParseCache();
    const cached = items.find((item) => item.key === cacheKey);
    if (!cached) return null;

    parseMemoryCache.set(cacheKey, cached.response);
    return cloneParsedResponse(cached.response);
  } catch {
    return null;
  }
}

async function writeCachedParse(cacheKey: string, response: ParsedPlanResponse) {
  try {
    const items = await readParseCache();
    const next = [{ key: cacheKey, response, createdAt: Date.now() }, ...items.filter((item) => item.key !== cacheKey)].slice(0, MAX_PARSE_CACHE_ITEMS);
    await AsyncStorage.setItem(PARSE_CACHE_KEY, JSON.stringify(next));
  } catch {
    // Cache is an optimization only; parsing should never fail because cache writes fail.
  }
}

async function readParseCache(): Promise<CachedParseItem[]> {
  const raw = await AsyncStorage.getItem(PARSE_CACHE_KEY);
  if (!raw) return [];
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((item) => item?.key && item?.response);
}

function tryFastLocalParse(text: string, currentDate: string): ParsedPlanResponse | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const range = parseWeekRange(trimmed, currentDate);
  const items: ParsedPlanItem[] = [];

  if (range) {
    const rangeSentence = findSentence(trimmed, range.raw) ?? trimmed;
    items.push(...parseDailyRangeActivities(rangeSentence, range.startDate, range.count));
  }

  if (!range) {
    items.push(...parseDailyHabits(trimmed, currentDate));
    items.push(...parseWeeklyHabits(trimmed, currentDate));
  }

  items.push(...parseRelativeDateEventsAndTasks(trimmed, currentDate));
  items.push(...parseWeekdayEventsAndTasks(trimmed, currentDate, range?.weekKind));

  const uniqueItems = dedupeItems(items);
  if (!uniqueItems.length) return null;
  return ParsedPlanResponseSchema.parse({ items: uniqueItems, warnings: [] });
}

function parseWeekRange(text: string, currentDate: string) {
  const match = text.match(/(下周|下个星期|下星期|本周|这周|这个星期|这星期|本星期)\s*(?:周|星期|礼拜)?([一二三四五六日天])\s*(?:到|至|-|~)\s*(?:周|星期|礼拜)?([一二三四五六日天])/);
  if (!match) return null;

  const weekKind: WeekKind = match[1].startsWith('下') ? 'next' : 'current';
  const startWeekday = chineseWeekdayIndex(match[2]);
  const endWeekday = chineseWeekdayIndex(match[3]);
  if (startWeekday === null || endWeekday === null) return null;

  const startDate = dateForWeekday(currentDate, startWeekday, weekKind);
  const count = endWeekday >= startWeekday ? endWeekday - startWeekday + 1 : 7 - startWeekday + endWeekday + 1;

  return {
    raw: match[0],
    weekKind,
    startDate,
    count,
  };
}

function findSentence(text: string, marker: string) {
  return text
    .split(/[。！？!?]/)
    .map((part) => part.trim())
    .find((part) => part.includes(marker));
}

function parseDailyRangeActivities(sentence: string, startDate: Date, count: number): ParsedPlanItem[] {
  const items: ParsedPlanItem[] = [];
  const spans: Array<[number, number]> = [];
  const durationPattern = /(?:每天|每日|天天)?\s*(早上|上午|中午|下午|晚上|晚间|晚|中午)?\s*(\d{1,2})(?:[:：](\d{2}))?\s*点?\s*([^，。；;、\d]+?)\s*(\d+(?:\.\d+)?)\s*(个?小时|小时|分钟|分)/g;
  const noDurationPattern = /(?:每天|每日|天天)?\s*(早上|上午|中午|下午|晚上|晚间|晚|中午)?\s*(\d{1,2})(?:[:：](\d{2}))?\s*点?\s*([^，。；;、]+?)(?=[，。；;、]|$)/g;

  for (const match of sentence.matchAll(durationPattern)) {
    const start = withTime(startDate, parseHour(match[1], match[2]), Number(match[3] ?? 0));
    const minutes = parseDuration(match[5], match[6]) ?? 30;
    const title = cleanTitle(match[4]);
    if (!title) continue;

    spans.push([match.index ?? 0, (match.index ?? 0) + match[0].length]);
    items.push({
      type: 'habit',
      title,
      description: `连续 ${count} 天执行。`,
      start_at: start.toISOString(),
      end_at: addMinutes(start, minutes).toISOString(),
      due_at: null,
      recurrence_rule: `FREQ=DAILY;COUNT=${count}`,
      reminder_minutes_before: 10,
      confidence: 0.95,
      needs_confirmation: false,
      reason: '本地快速解析：识别到有边界的连续日期范围。',
    });
  }

  for (const match of sentence.matchAll(noDurationPattern)) {
    const span: [number, number] = [match.index ?? 0, (match.index ?? 0) + match[0].length];
    if (spans.some(([start, end]) => span[0] < end && span[1] > start)) continue;

    const title = cleanTitle(match[4]);
    if (!title || /\d+\s*(个?小时|小时|分钟|分)/.test(title)) continue;

    const start = withTime(startDate, parseHour(match[1], match[2]), Number(match[3] ?? 0));
    items.push({
      type: 'habit',
      title,
      description: `连续 ${count} 天执行。`,
      start_at: start.toISOString(),
      end_at: addMinutes(start, 30).toISOString(),
      due_at: null,
      recurrence_rule: `FREQ=DAILY;COUNT=${count}`,
      reminder_minutes_before: 10,
      confidence: 0.86,
      needs_confirmation: true,
      reason: '本地快速解析：未写明持续时间，暂按 30 分钟处理。',
    });
  }

  return items;
}

function parseDailyHabits(text: string, currentDate: string): ParsedPlanItem[] {
  const items: ParsedPlanItem[] = [];
  const clauses = splitClauses(text);

  for (const clause of clauses) {
    const match = clause.match(/(?:每天|每日|天天)\s*(早上|上午|中午|下午|晚上|晚间|晚)?\s*(\d{1,2})(?:[:：](\d{2}))?\s*点?\s*([^，。；;、]+?)(?=$|[，。；;、])/);
    if (!match) continue;

    const start = withTime(parseLocalDate(currentDate), parseHour(match[1], match[2]), Number(match[3] ?? 0));
    const duration = match[4].match(/(\d+(?:\.\d+)?)\s*(个?小时|小时|分钟|分)/);
    const minutes = duration ? parseDuration(duration[1], duration[2]) ?? 30 : 30;
    const title = cleanTitle(match[4]);
    if (!title) continue;

    items.push({
      type: 'habit',
      title,
      description: '每天重复执行。',
      start_at: start.toISOString(),
      end_at: addMinutes(start, minutes).toISOString(),
      due_at: null,
      recurrence_rule: 'FREQ=DAILY',
      reminder_minutes_before: 10,
      confidence: 0.9,
      needs_confirmation: !duration,
      reason: duration ? '本地极速解析：识别到每天重复计划。' : '本地极速解析：未写明持续时间，暂按 30 分钟处理。',
    });
  }

  return items;
}

function parseWeeklyHabits(text: string, currentDate: string): ParsedPlanItem[] {
  const items: ParsedPlanItem[] = [];
  const clauses = splitClauses(text);

  for (const clause of clauses) {
    const match = clause.match(/(?:每周|每星期|每礼拜)\s*([一二三四五六日天、,，和到至\-~]+)\s*(早上|上午|中午|下午|晚上|晚间|晚)?\s*(\d{1,2})(?:[:：](\d{2}))?\s*点?\s*([^，。；;、]+?)(?=$|[，。；;、])/);
    if (!match) continue;

    const weekdays = parseWeekdayList(match[1]);
    if (!weekdays.length) continue;

    const firstWeekday = weekdays[0];
    const start = withTime(dateForWeekday(currentDate, firstWeekday), parseHour(match[2], match[3]), Number(match[4] ?? 0));
    const duration = match[5].match(/(\d+(?:\.\d+)?)\s*(个?小时|小时|分钟|分)/);
    const minutes = duration ? parseDuration(duration[1], duration[2]) ?? 30 : 30;
    const title = cleanTitle(match[5]);
    if (!title) continue;

    items.push({
      type: 'habit',
      title,
      description: '每周重复执行。',
      start_at: start.toISOString(),
      end_at: addMinutes(start, minutes).toISOString(),
      due_at: null,
      recurrence_rule: `FREQ=WEEKLY;BYDAY=${weekdays.map((day) => WEEKDAY_RRULE[day]).join(',')}`,
      reminder_minutes_before: 10,
      confidence: 0.9,
      needs_confirmation: !duration,
      reason: duration ? '本地极速解析：识别到每周重复计划。' : '本地极速解析：未写明持续时间，暂按 30 分钟处理。',
    });
  }

  return items;
}

function parseRelativeDateEventsAndTasks(text: string, currentDate: string): ParsedPlanItem[] {
  const items: ParsedPlanItem[] = [];
  const clauses = splitClauses(text);

  for (const clause of clauses) {
    if (/每天|每日|天天|每周|每星期|每礼拜/.test(clause)) continue;

    const match = clause.match(/(今天|明天|后天|大后天|今晚|明晚|后天晚上|下周[一二三四五六日天]|本周[一二三四五六日天]|这周[一二三四五六日天])\s*(早上|上午|中午|下午|晚上|晚间|晚)?\s*(\d{1,2})(?:[:：](\d{2}))?\s*点?/);
    if (!match || match.index === undefined) continue;

    const parsedDate = dateFromToken(match[1], currentDate);
    if (!parsedDate) continue;

    const period = match[2] ?? parsedDate.period;
    const start = withTime(parsedDate.date, parseHour(period, match[3]), Number(match[4] ?? 0));
    const tail = clause.slice(match.index + match[0].length);
    const duration = tail.match(/(\d+(?:\.\d+)?)\s*(个?小时|小时|分钟|分)/);
    const minutes = duration ? parseDuration(duration[1], duration[2]) ?? 60 : 60;
    const isTask = /前|之前|截止|截至/.test(tail);
    const title = cleanTitle(tail.replace(/^(前|之前|截止|截至)/, ''));
    if (!title) continue;

    if (isTask) {
      items.push({
        type: 'task',
        title,
        description: '按明确截止时间导入。',
        start_at: null,
        end_at: null,
        due_at: start.toISOString(),
        recurrence_rule: null,
        reminder_minutes_before: 10,
        confidence: 0.9,
        needs_confirmation: false,
        reason: '本地极速解析：识别到相对日期截止时间。',
      });
    } else {
      items.push({
        type: 'calendar_event',
        title,
        description: '按明确开始时间导入。',
        start_at: start.toISOString(),
        end_at: addMinutes(start, minutes).toISOString(),
        due_at: null,
        recurrence_rule: null,
        reminder_minutes_before: 10,
        confidence: 0.88,
        needs_confirmation: !duration,
        reason: duration ? '本地极速解析：识别到相对日期日程。' : '本地极速解析：未写明结束时间，暂按 1 小时处理。',
      });
    }
  }

  return items;
}

function parseWeekdayEventsAndTasks(text: string, currentDate: string, defaultWeekKind?: WeekKind): ParsedPlanItem[] {
  const items: ParsedPlanItem[] = [];
  const clauses = splitClauses(text);

  for (const clause of clauses) {
    if (/(?:周|星期|礼拜)?[一二三四五六日天]\s*(?:到|至|-|~)\s*(?:周|星期|礼拜)?[一二三四五六日天]/.test(clause)) continue;

    const match = clause.match(/(?:(下周|下个星期|下星期|本周|这周|这个星期|这星期|本星期)\s*)?(?:周|星期|礼拜)([一二三四五六日天])\s*(早上|上午|中午|下午|晚上|晚间|晚|中午)?\s*(\d{1,2})(?:[:：](\d{2}))?\s*点?/);
    if (!match || match.index === undefined) continue;

    const weekday = chineseWeekdayIndex(match[2]);
    if (weekday === null) continue;

    const weekKind = weekKindFromPrefix(match[1]) ?? defaultWeekKind;
    const start = withTime(dateForWeekday(currentDate, weekday, weekKind), parseHour(match[3], match[4]), Number(match[5] ?? 0));
    const tail = clause.slice(match.index + match[0].length);
    const duration = tail.match(/(\d+(?:\.\d+)?)\s*(个?小时|小时|分钟|分)/);
    const minutes = duration ? parseDuration(duration[1], duration[2]) ?? 60 : 60;
    const isTask = /前|之前|截止|截至/.test(tail);
    const title = cleanTitle(tail.replace(/^(前|之前|截止|截至)/, ''));
    if (!title) continue;

    if (isTask) {
      items.push({
        type: 'task',
        title,
        description: '按明确截止时间导入。',
        start_at: null,
        end_at: null,
        due_at: start.toISOString(),
        recurrence_rule: null,
        reminder_minutes_before: 10,
        confidence: 0.9,
        needs_confirmation: false,
        reason: '本地快速解析：识别到截止时间。',
      });
    } else {
      items.push({
        type: 'calendar_event',
        title,
        description: '按明确开始时间导入。',
        start_at: start.toISOString(),
        end_at: addMinutes(start, minutes).toISOString(),
        due_at: null,
        recurrence_rule: null,
        reminder_minutes_before: 10,
        confidence: 0.9,
        needs_confirmation: false,
        reason: duration ? '本地快速解析：识别到明确日程时间。' : '本地快速解析：未写明结束时间，暂按 1 小时处理。',
      });
    }
  }

  return items;
}

function normalizeParsedResponse(response: ParsedPlanResponse, sourceText: string): ParsedPlanResponse {
  const count = boundedDailyCount(sourceText);
  if (!count) return response;

  return {
    ...response,
    items: response.items.map((item) => {
      if (item.type !== 'habit') return item;
      const rule = item.recurrence_rule?.toUpperCase() ?? '';
      const shouldNormalize = !item.recurrence_rule || rule.includes('FREQ=WEEKLY');
      if (!shouldNormalize) return item;

      return {
        ...item,
        recurrence_rule: `FREQ=DAILY;COUNT=${count}`,
        reason: appendReason(item.reason, `识别到原文是有结束边界的日期范围，已按连续 ${count} 天处理。`),
      };
    }),
  };
}

function boundedDailyCount(text: string) {
  if (/每周|每星期|每礼拜|长期|以后|一直/.test(text)) return null;

  const continuous = text.match(/连续\s*(\d{1,3})\s*天/);
  if (continuous?.[1]) return Number(continuous[1]);

  const range = parseWeekRange(text, localDateKey());
  return range?.count ?? null;
}

function weekKindFromPrefix(prefix?: string): WeekKind | undefined {
  if (!prefix) return undefined;
  return prefix.startsWith('下') ? 'next' : 'current';
}

function splitClauses(text: string) {
  return text
    .split(/[，,。；;、\n]/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function parseWeekdayList(value: string) {
  const normalized = value.replace(/[、,，和\s]/g, '');
  const range = normalized.match(/([一二三四五六日天])(?:到|至|-|~)([一二三四五六日天])/);
  if (range) {
    const start = chineseWeekdayIndex(range[1]);
    const end = chineseWeekdayIndex(range[2]);
    if (start === null || end === null) return [];

    const days: number[] = [];
    let cursor = start;
    while (days.length < 7) {
      days.push(cursor);
      if (cursor === end) break;
      cursor = (cursor + 1) % 7;
    }
    return days;
  }

  return [...normalized]
    .map((day) => chineseWeekdayIndex(day))
    .filter((day): day is number => day !== null);
}

function dateFromToken(token: string, currentDate: string): { date: Date; period?: string } | null {
  const today = parseLocalDate(currentDate);
  if (token === '今天') return { date: today };
  if (token === '明天') return { date: addDays(today, 1) };
  if (token === '后天') return { date: addDays(today, 2) };
  if (token === '大后天') return { date: addDays(today, 3) };
  if (token === '今晚') return { date: today, period: '晚上' };
  if (token === '明晚') return { date: addDays(today, 1), period: '晚上' };
  if (token === '后天晚上') return { date: addDays(today, 2), period: '晚上' };

  const week = token.match(/(下周|本周|这周)([一二三四五六日天])/);
  if (week) {
    const weekday = chineseWeekdayIndex(week[2]);
    if (weekday === null) return null;
    return { date: dateForWeekday(currentDate, weekday, week[1] === '下周' ? 'next' : 'current') };
  }

  return null;
}

function dateForWeekday(currentDate: string, weekday: number, weekKind?: WeekKind) {
  const today = parseLocalDate(currentDate);
  const currentMonday = addDays(today, -(today.getDay() === 0 ? 6 : today.getDay() - 1));
  const baseMonday = weekKind === 'next' ? addDays(currentMonday, 7) : currentMonday;
  const candidate = addDays(baseMonday, weekday === 0 ? 6 : weekday - 1);

  if (!weekKind && candidate < startOfLocalDay(today)) return addDays(candidate, 7);
  return candidate;
}

function parseLocalDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function startOfLocalDay(date: Date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function withTime(date: Date, hour: number, minute: number) {
  const copy = new Date(date);
  copy.setHours(hour, minute, 0, 0);
  return copy;
}

function addDays(date: Date, days: number) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

function addMinutes(date: Date, minutes: number) {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

function parseHour(period: string | undefined, hourText: string) {
  let hour = Number(hourText);
  if ((period === '下午' || period === '晚上' || period === '晚间' || period === '晚') && hour < 12) hour += 12;
  if (period === '中午' && hour < 11) hour += 12;
  return hour;
}

function parseDuration(amountText: string, unit: string) {
  const amount = Number(amountText);
  if (!Number.isFinite(amount)) return null;
  if (unit.includes('小时')) return Math.round(amount * 60);
  return Math.round(amount);
}

function cleanTitle(value: string) {
  return value
    .replace(/(\d+(?:\.\d+)?)\s*(个?小时|小时|分钟|分)/g, '')
    .replace(/^(去|做|进行|开始|把|要|需要|前|之前|截止|截至)\s*/, '')
    .replace(/[。；;，,、\s]+$/g, '')
    .trim();
}

function chineseWeekdayIndex(value: string) {
  return WEEKDAY_INDEX[value] ?? null;
}

function dedupeItems(items: ParsedPlanItem[]) {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = [item.type, item.title, item.start_at, item.due_at, item.recurrence_rule].join('|');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function appendReason(reason: string | null | undefined, addition: string) {
  return reason ? `${reason} ${addition}` : addition;
}
