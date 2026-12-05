const NBSP = /[\u00A0\u2007\u2009\u202F]/g;

/** Приводит строку к виду, пригодному для сравнения: без ё, кавычек-ёлочек, разных тире и лишних пробелов. */
export function normalize(raw: string): string {
  return raw
    .normalize("NFKC")
    .replace(NBSP, " ")
    .replace(/[‐‑‒–—−]/g, "-")
    .replace(/[«»„“”]/g, '"')
    .replace(/Ё/g, "Е")
    .replace(/ё/g, "е")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * Канонический вид числа: «1 000» и «1,000» → «1000», «12,5» → «12.5».
 * Десятичный разделитель — точка, разделители разрядов убираются.
 */
export function normalizeNumber(raw: string): string {
  let value = raw.replace(NBSP, " ").replace(/\s/g, "").replace(/−/g, "-");
  if (/^-?\d{1,3}(?:[.,]\d{3})+$/.test(value)) {
    value = value.replace(/[.,]/g, "");
  } else if (/^-?\d+,\d+$/.test(value)) {
    value = value.replace(",", ".");
  }
  return value.replace(/^\+/, "");
}

const MONTHS: Record<string, string> = {
  января: "01",
  февраля: "02",
  марта: "03",
  апреля: "04",
  мая: "05",
  июня: "06",
  июля: "07",
  августа: "08",
  сентября: "09",
  октября: "10",
  ноября: "11",
  декабря: "12",
};

export function normalizeDate(raw: string): string {
  const value = normalize(raw);
  const numeric = value.match(/^(\d{1,2})[./](\d{1,2})[./](\d{2,4})$/);
  if (numeric) {
    const [, d, m, y] = numeric;
    const yearValue = y ?? "";
    const year = yearValue.length === 2 ? `20${yearValue}` : yearValue;
    return `${d?.padStart(2, "0")}.${m?.padStart(2, "0")}.${year}`;
  }
  const textual = value.match(/^(\d{1,2})\s+([а-я]+)(?:\s+(\d{4}))?/);
  if (textual) {
    const day = textual[1]?.padStart(2, "0");
    const month = MONTHS[textual[2] ?? ""];
    const year = textual[3] ?? "";
    return month ? `${day}.${month}${year ? `.${year}` : ""}` : value;
  }
  const yearOnly = value.match(/^(\d{4})(?:\s*(?:г\.?|года?|году?))?$/);
  if (yearOnly) return yearOnly[1] ?? value;
  return value;
}

const UNIT_ALIASES: Array<[RegExp, string]> = [
  [/^(?:₽|руб\.?|рублей|рубля|рубль)$/u, "₽"],
  [/^(?:\$|долл\.?|долларов|доллара|доллар)$/u, "$"],
  [/^€$/u, "€"],
  [/^(?:%|процент(?:ов|а)?)$/u, "%"],
  [/^(?:тыс\.?|тысяч[аи]?)$/u, "тыс"],
  [/^млн\.?$/u, "млн"],
  [/^млрд\.?$/u, "млрд"],
  [/^(?:км)$/u, "км"],
  [/^(?:см)$/u, "см"],
  [/^(?:мм)$/u, "мм"],
  [/^(?:кг)$/u, "кг"],
  [/^(?:мг)$/u, "мг"],
  [/^(?:°c|°с)$/u, "°c"],
  [/^(?:час(?:а|ов)?|ч)$/u, "ч"],
  [/^(?:мин(?:ут[аы])?)$/u, "мин"],
  [/^(?:сек(?:унд[аы])?|с)$/u, "с"],
];

export function normalizeUnit(raw: string): string {
  const value = normalize(raw).replace(/\.$/, "");
  for (const [pattern, canonical] of UNIT_ALIASES) {
    if (pattern.test(value)) return canonical;
  }
  return value;
}

/** Убирает кавычки и внешние пробелы у термина. */
export function normalizeTerm(raw: string): string {
  return normalize(raw).replace(/^["'«»]+|["'«»]+$/g, "").trim();
}

export function digitsOf(value: string): string {
  return value.replace(/\D/g, "");
}

/**
 * Падежные окончания. Имена в тексте склоняются («Иваном Петровым» → «Иван Петров»),
 * и это не потеря факта. Отсекаем одно окончание, если основа остаётся осмысленной.
 * «Петров» и «Петровв» при этом остаются разными — опечатка в фамилии ловится.
 */
const CASE_ENDINGS = [
  "ыми",
  "ими",
  "ого",
  "его",
  "ому",
  "ему",
  "ами",
  "ями",
  "ах",
  "ях",
  "ую",
  "юю",
  "ая",
  "яя",
  "ое",
  "ее",
  "ые",
  "ие",
  "ых",
  "их",
  "ым",
  "им",
  "ой",
  "ей",
  "ом",
  "ем",
  "ам",
  "ям",
  "ый",
  "ий",
  "а",
  "я",
  "у",
  "ю",
  "ы",
  "и",
  "е",
  "й",
  "ь",
  "о",
];

export function caseStem(word: string): string {
  for (const ending of CASE_ENDINGS) {
    if (word.length > ending.length && word.endsWith(ending)) {
      const stem = word.slice(0, -ending.length);
      if (stem.length >= 3) return stem;
    }
  }
  return word;
}

/** Ключ для сравнения имён: основа каждого слова без падежного окончания. */
export function normalizeName(raw: string): string {
  return normalize(raw)
    .split(/\s+/u)
    .filter(Boolean)
    .map(caseStem)
    .join(" ");
}

const cache = new Map<string, number>();

/** Расстояние Левенштейна с ранним выходом: длинные строки не сравниваем. */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  if (Math.abs(a.length - b.length) > 4) return 99;
  const key = `${a}\u0000${b}`;
  const cached = cache.get(key);
  if (cached !== undefined) return cached;

  const previous = new Array<number>(b.length + 1);
  const current = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) previous[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    current[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        (current[j - 1] ?? 0) + 1,
        (previous[j] ?? 0) + 1,
        (previous[j - 1] ?? 0) + cost,
      );
    }
    for (let j = 0; j <= b.length; j += 1) previous[j] = current[j] ?? 0;
  }

  const distance = previous[b.length] ?? 0;
  if (cache.size > 2000) cache.clear();
  cache.set(key, distance);
  return distance;
}
