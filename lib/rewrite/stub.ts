import type { Simplicity } from "@/lib/types";

/**
 * В JS \b работает только с латиницей, поэтому границы слов заданы
 * через lookaround по \p{L} — иначе русские слова не находятся.
 */
const REPLACEMENTS: Array<[RegExp, string]> = [
  [/(?<![\p{L}])в рамках(?![\p{L}])/giu, "в ходе"],
  [/(?<![\p{L}])в связи с тем, что(?![\p{L}])/giu, "потому что"],
  [/(?<![\p{L}])по причине того, что(?![\p{L}])/giu, "потому что"],
  [/(?<![\p{L}])на сегодняшний день(?![\p{L}])/giu, "сейчас"],
  [/(?<![\p{L}])в настоящее время(?![\p{L}])/giu, "сейчас"],
  [/(?<![\p{L}])в данный момент(?![\p{L}])/giu, "сейчас"],
  [/(?<![\p{L}])имеет место быть(?![\p{L}])/giu, "есть"],
  [/(?<![\p{L}])имеет место(?![\p{L}])/giu, "есть"],
  [/(?<![\p{L}])данных(?![\p{L}])/giu, "этих"],
  [/(?<![\p{L}])данным(?![\p{L}])/giu, "этим"],
  [/(?<![\p{L}])данная(?![\p{L}])/giu, "эта"],
  [/(?<![\p{L}])данное(?![\p{L}])/giu, "это"],
  [/(?<![\p{L}])данные(?![\p{L}])/giu, "эти"],
  [/(?<![\p{L}])данный(?![\p{L}])/giu, "этот"],
  [/(?<![\p{L}])осуществляется(?![\p{L}])/giu, "идёт"],
  [/(?<![\p{L}])осуществляться(?![\p{L}])/giu, "идти"],
  [/(?<![\p{L}])осуществляет(?![\p{L}])/giu, "делает"],
  [/(?<![\p{L}])осуществлять(?![\p{L}])/giu, "делать"],
  [/(?<![\p{L}])проводится(?![\p{L}])/giu, "идёт"],
  [/(?<![\p{L}])производится(?![\p{L}])/giu, "идёт"],
  [/(?<![\p{L}])необходимо отметить, что(?![\p{L}])/giu, ""],
  [/(?<![\p{L}])следует отметить, что(?![\p{L}])/giu, ""],
  [/(?<![\p{L}])стоит отметить, что(?![\p{L}])/giu, ""],
  [/(?<![\p{L}])следует подчеркнуть, что(?![\p{L}])/giu, ""],
  [/(?<![\p{L}])таким образом,?\s*/giu, ""],
];

/**
 * Ссылки и адреса почты нельзя делить на предложения и капитализировать:
 * «https://example.com/report» не должен превращаться в «https://example. Com».
 * На время обработки заменяем их служебными метками.
 */
const PROTECTED = /(?:https?:\/\/|www\.)[^\s<>"«»]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+/giu;

function protectLinks(text: string): { text: string; restore: (value: string) => string } {
  const values: string[] = [];
  const masked = text.replace(PROTECTED, (match) => {
    values.push(match);
    return `\uE000${values.length - 1}\uE001`;
  });
  return {
    text: masked,
    restore: (value) =>
      value.replace(/\uE000(\d+)\uE001/gu, (_match, index: string) => values[Number(index)] ?? ""),
  };
}

function capitalizeFirst(value: string): string {
  const trimmed = value.trimStart();
  if (!trimmed) return "";
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function tidy(sentence: string): string {
  return sentence
    .replace(/[ \t]{2,}/gu, " ")
    .replace(/\s+([,.;:!?])/gu, "$1")
    .replace(/^[,;:\s]+/u, "")
    .trim();
}

/** Делит длинное предложение по запятой, ближайшей к середине. */
function splitLongSentence(sentence: string, level: Simplicity): string {
  if (level === "careful") return sentence;
  const words = sentence.trim().split(/\s+/u).filter(Boolean);
  const limit = level === "simple" ? 18 : 26;
  if (words.length <= limit) return sentence;

  const trailing = sentence.match(/[.!?…]+["»)\]]*$/u)?.[0] ?? "";
  const body = (trailing ? sentence.slice(0, -trailing.length) : sentence).trim();
  const parts = body.split(/(?<=,)\s+/u);
  if (parts.length < 2) return sentence;

  let bestIndex = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  let consumed = 0;
  for (let i = 0; i < parts.length - 1; i += 1) {
    consumed += (parts[i] ?? "").split(/\s+/u).filter(Boolean).length;
    const distance = Math.abs(consumed - words.length / 2);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = i;
    }
  }

  const headRaw = parts.slice(0, bestIndex + 1).join(" ").trim();
  const tailRaw = parts.slice(bestIndex + 1).join(" ").trim();
  if (!headRaw || !tailRaw) return sentence;

  const head = `${headRaw.replace(/,$/u, "")}.`;
  const tail = `${capitalizeFirst(tailRaw)}${trailing || "."}`;
  return `${head} ${tail}`;
}

function processSentence(sentence: string, level: Simplicity): string {
  let text = sentence;
  for (const [pattern, replacement] of REPLACEMENTS) {
    text = text.replace(pattern, replacement);
  }
  text = tidy(text);
  if (!text) return "";
  text = capitalizeFirst(text);
  return splitLongSentence(text, level);
}

function processBody(body: string, level: Simplicity): string {
  const sentences: string[] = [];
  const pattern = /[^.!?…]+[.!?…]+(?:["»)\]]*)?\s*/gu;
  let lastIndex = 0;
  let match: RegExpExecArray | null = pattern.exec(body);

  while (match !== null) {
    lastIndex = match.index + match[0].length;
    const processed = processSentence(match[0], level);
    if (processed) sentences.push(processed);
    match = pattern.exec(body);
  }

  const rest = body.slice(lastIndex).trim();
  if (rest) {
    const processed = processSentence(rest, level);
    if (processed) sentences.push(processed);
  }

  return sentences.join(" ").replace(/\s+/gu, " ").trim();
}

/**
 * Локальный демо-переписчик: работает без внешних запросов и без ключа.
 * Меняет только формулировки и длину предложений, не трогая цифры, имена и ссылки.
 * Это не модель и не замена модели — режим для разработки и демонстрации интерфейса.
 */
export function stubRewrite(text: string, level: Simplicity): string {
  const { text: masked, restore } = protectLinks(text.replace(/\r\n/g, "\n"));
  const paragraphs = masked.split(/\n{2,}/u);
  const result: string[] = [];

  for (const paragraph of paragraphs) {
    const lines = paragraph.split("\n");
    const processedLines: string[] = [];

    for (const line of lines) {
      const listMatch = line.match(/^(\s*(?:[-*•—]|\d+[.)])\s+)(.*)$/u);
      const prefix = listMatch?.[1] ?? "";
      const body = listMatch?.[2] ?? line;
      const processed = processBody(body, level);
      processedLines.push(`${prefix}${processed}`.trimEnd());
    }

    result.push(processedLines.join("\n").trim());
  }

  return restore(result.join("\n\n").trim());
}
