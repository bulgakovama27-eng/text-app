import type { FactKind } from "@/lib/types";
import {
  caseStem,
  normalize,
  normalizeDate,
  normalizeName,
  normalizeNumber,
  normalizeTerm,
  normalizeUnit,
} from "./normalize";

export interface ExtractedEntity {
  kind: FactKind;
  /** Как выглядит в тексте (обрезаны хвостовые пробелы и знаки препинания). */
  value: string;
  normalized: string;
  start: number;
  end: number;
}

interface Rule {
  kind: FactKind;
  pattern: RegExp;
  normalize: (raw: string) => string;
  /** Дополнительный фильтр после нормализации. */
  accept?: (value: string, match: RegExpExecArray, text: string) => boolean;
}

const MONTH_PATTERN =
  "(?:января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)";

/** Частые имена, города и организации, которые встречаются одним словом. */
export const KNOWN_PROPER = new Set(
  [
    "москва",
    "москвы",
    "москве",
    "санкт-петербург",
    "петербург",
    "россия",
    "россии",
    "россию",
    "рф",
    "ссср",
    "сибирь",
    "урал",
    "иван",
    "пётр",
    "петр",
    "анна",
    "мария",
    "сергей",
    "алексей",
    "екатерина",
    "ольга",
    "николай",
    "александр",
    "татьяна",
    "наталья",
    "дмитрий",
    "андрей",
    "михаил",
    "елена",
    "ирина",
    "светлана",
    "владимир",
    "илон",
    "маск",
  ].map((word) => normalize(word)),
);

const SENTENCE_START =
  /(?:^|[.!?…:]\s+|\n\s*)$/;

/** Основы известных имён: «Москву» и «Москве» дают одну основу. */
const KNOWN_PROPER_STEMS = new Set([...KNOWN_PROPER].map((word) => caseStem(word)));

const LEADING_STOPWORDS = new Set(
  [
    "сегодня",
    "вчера",
    "завтра",
    "например",
    "однако",
    "поэтому",
    "кроме",
    "также",
    "если",
    "когда",
    "потом",
    "затем",
    "далее",
    "теперь",
    "здесь",
    "тогда",
    "что",
    "это",
    "все",
    "мы",
    "вы",
    "они",
    "он",
    "она",
    "по",
    "на",
    "из",
    "от",
    "до",
    "для",
    "при",
    "без",
  ].map((word) => normalize(word)),
);

function stripTrailing(raw: string): string {
  return raw.replace(/[\s.,;:!?)\]]+$/u, "").trim();
}

const rules: Rule[] = [
  {
    kind: "link",
    pattern: /(?:https?:\/\/|www\.)[^\s<>"«»]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+/giu,
    normalize: (raw) =>
      stripTrailing(raw).toLowerCase().replace(/^www\./u, "").replace(/\/$/u, ""),
  },
  {
    kind: "date",
    pattern: /(?<!\d)\d{1,2}[./]\d{1,2}[./]\d{2,4}(?!\d)/gu,
    normalize: normalizeDate,
  },
  {
    kind: "date",
    pattern: new RegExp(
      `(?<!\\d)\\d{1,2}\\s+${MONTH_PATTERN}(?:\\s+\\d{4})?(?:\\s*(?:г\\.|года))?`,
      "giu",
    ),
    normalize: normalizeDate,
  },
  {
    kind: "date",
    pattern: /(?<!\d)(?:19|20)\d{2}\s*(?:г\.|года|год|году)(?!\p{L})/giu,
    normalize: normalizeDate,
  },
  {
    kind: "date",
    pattern: /(?<!\p{L})[IVX]{2,4}\s+век[ае]?(?!\p{L})/giu,
    normalize: (raw) => normalize(raw),
  },
  {
    kind: "date",
    pattern: /(?<!\p{L})в\s+\d{2}-?х(?![\p{L}])/giu,
    normalize: (raw) => normalize(raw),
  },
  {
    kind: "money_unit",
    pattern:
      /(?<![\d.,])\d+(?:[ \u00A0\u202F]\d{3})*(?:[.,]\d+)?\s*(?:₽|руб(?:\.|ля|лей|ль)?|долл(?:\.|ара|аров)?|\$|€|тыс(?:\.|ячи|яч)?|млн|млрд|%|км|см|мм|кг|мг|°C|°С|ч|мин|сек|шт|л|т|г)(?![\p{L}])/giu,
    normalize: (raw) => {
      const match = normalize(raw).match(/^([\d\s.,-]+?)\s*([^\d\s]+)$/u);
      if (!match) return normalize(raw);
      const [, numberPart, unitPart] = match;
      return `${normalizeNumber(numberPart ?? "")} ${normalizeUnit(unitPart ?? "")}`;
    },
  },
  {
    kind: "number",
    pattern: /(?<![\d.,])-?\d+(?:[ \u00A0\u202F]\d{3})*(?:[.,]\d+)?(?![\d])/gu,
    normalize: normalizeNumber,
  },
  {
    kind: "term",
    pattern: /«[^»\n]{2,60}»|"[^"\n]{2,60}"/gu,
    normalize: normalizeTerm,
  },
  {
    kind: "term",
    pattern: /(?<![\p{L}\d])[А-ЯЁA-Z]{2,6}(?![\p{L}])/gu,
    normalize: (raw) => normalize(raw),
  },
  {
    kind: "term",
    pattern: /(?<![\p{L}\d])[A-Za-z][A-Za-z-]{2,}(?![\p{L}])/gu,
    normalize: (raw) => normalize(raw),
  },
  {
    kind: "name",
    pattern:
      /(?<![\p{L}])(?:[А-ЯЁ][а-яё]+(?:-[А-ЯЁ][а-яё]+)?)(?:\s+(?:[А-ЯЁ][а-яё]+(?:-[А-ЯЁ][а-яё]+)?)){1,3}(?![\p{L}])/gu,
    normalize: (raw) => normalizeName(raw),
    accept: (value, match, text) => {
      const words = value.split(/\s+/u);
      const startsSentence = SENTENCE_START.test(text.slice(0, match.index).slice(-40));
      if (startsSentence && words.length === 2) {
        const first = normalize(words[0] ?? "");
        if (LEADING_STOPWORDS.has(first)) return false;
        if (!KNOWN_PROPER.has(first) && !/[А-ЯЁ][а-яё]+-[А-ЯЁ]/u.test(words[0] ?? "")) {
          // «Сегодня Иван» — оставляем только второе слово правилу одиночных имён.
          return false;
        }
      }
      return true;
    },
  },
];

function markCovered(covered: Uint8Array, start: number, end: number): void {
  for (let i = start; i < end && i < covered.length; i += 1) covered[i] = 1;
}

function isCovered(covered: Uint8Array, start: number, end: number): boolean {
  for (let i = start; i < end && i < covered.length; i += 1) {
    if (covered[i]) return true;
  }
  return false;
}

/**
 * Достаёт из текста все сущности, которые нельзя терять при переписывании.
 * Порядок правил задаёт приоритет: ссылка важнее даты, дата важнее числа.
 */
export function extractEntities(text: string): ExtractedEntity[] {
  if (!text) return [];
  const covered = new Uint8Array(text.length);
  const entities: ExtractedEntity[] = [];

  for (const rule of rules) {
    const pattern = new RegExp(
      rule.pattern.source,
      rule.pattern.flags.includes("g") ? rule.pattern.flags : `${rule.pattern.flags}g`,
    );
    let match: RegExpExecArray | null = pattern.exec(text);
    while (match !== null) {
      if (match[0].length === 0) {
        pattern.lastIndex += 1;
        match = pattern.exec(text);
        continue;
      }
      const start = match.index;
      const end = start + match[0].length;
      const raw = match[0];
      const value = stripTrailing(raw);
      if (value && !isCovered(covered, start, end)) {
        const normalized = rule.normalize(value);
        const accepted = normalized.length > 0 && (rule.accept?.(value, match, text) ?? true);
        if (accepted) {
          markCovered(covered, start, end);
          entities.push({ kind: rule.kind, value, normalized, start, end });
        }
      }
      match = pattern.exec(text);
    }
  }

  // Одиночные имена: только те, что есть в словаре частых имён и топонимов.
  const singleName = /(?<![\p{L}])([А-ЯЁ][а-яё]{2,})(?![\p{L}])/gu;
  let single: RegExpExecArray | null = singleName.exec(text);
  while (single !== null) {
    const start = single.index;
    const end = start + single[0].length;
    const full = normalize(single[0]);
    const known = KNOWN_PROPER.has(full) || KNOWN_PROPER_STEMS.has(caseStem(full));
    if (known && !isCovered(covered, start, end) && !isInsideEntity(entities, start, end)) {
      markCovered(covered, start, end);
      entities.push({
        kind: "name",
        value: single[0],
        normalized: normalizeName(single[0]),
        start,
        end,
      });
    }
    single = singleName.exec(text);
  }

  return entities.sort((a, b) => a.start - b.start);
}

function isInsideEntity(entities: ExtractedEntity[], start: number, end: number): boolean {
  return entities.some((entity) => start < entity.end && end > entity.start);
}
