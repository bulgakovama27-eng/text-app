import { facts as factLabels } from "@/content/ru";
import type { FactGroup, FactHighlight, FactItem, FactKind, FactReport } from "@/lib/types";
import { extractEntities, type ExtractedEntity } from "./extract";
import { digitsOf, levenshtein } from "./normalize";

const GROUP_BY_KIND: Record<FactKind, FactGroup["id"]> = {
  number: "numbers",
  date: "dates",
  money_unit: "money_units",
  name: "names",
  term: "terms",
  link: "links",
};

const GROUP_ORDER: FactGroup["id"][] = [
  "numbers",
  "dates",
  "money_units",
  "names",
  "terms",
  "links",
];

interface Bucket {
  kind: FactKind;
  value: string;
  normalized: string;
  count: number;
}

function bucketize(entities: ExtractedEntity[]): Map<string, Bucket> {
  const map = new Map<string, Bucket>();
  for (const entity of entities) {
    const key = `${entity.kind}|${entity.normalized}`;
    const existing = map.get(key);
    if (existing) existing.count += 1;
    else
      map.set(key, {
        kind: entity.kind,
        value: entity.value,
        normalized: entity.normalized,
        count: 1,
      });
  }
  return map;
}

function isSimilar(input: string, output: string): boolean {
  if (!input || !output) return false;
  if (input === output) return true;
  const inputDigits = digitsOf(input);
  const outputDigits = digitsOf(output);
  if (inputDigits && outputDigits && inputDigits !== outputDigits) return false;
  if (inputDigits && inputDigits === outputDigits) return true;
  const distance = levenshtein(input, output);
  return distance <= 2;
}

function issueRank(item: FactItem): number {
  const rank: Record<FactItem["status"], number> = {
    missing: 0,
    changed: 1,
    added: 2,
    kept: 3,
  };
  return rank[item.status];
}

/**
 * Сверяет сущности исходника и результата. Никаких вопросов к модели —
 * только детерминированное сравнение.
 */
export function compareFacts(input: string, output: string): FactReport {
  const inputEntities = extractEntities(input);
  const outputEntities = extractEntities(output);

  const inBuckets = bucketize(inputEntities);
  const outBuckets = bucketize(outputEntities);

  const items = new Map<string, FactItem>();
  const kindByKey = new Map<string, FactKind>();
  const missing: Bucket[] = [];
  const consumed = new Set<string>();

  for (const [key, bucket] of inBuckets) {
    const out = outBuckets.get(key);
    const countOut = out?.count ?? 0;
    const item: FactItem = {
      value: bucket.value,
      normalized: bucket.normalized,
      countIn: bucket.count,
      countOut,
      status: countOut >= bucket.count ? "kept" : "missing",
    };
    items.set(key, item);
    kindByKey.set(key, bucket.kind);
    if (item.status === "missing") missing.push(bucket);
  }

  const addedBuckets: Bucket[] = [];
  for (const [key, bucket] of outBuckets) {
    if (inBuckets.has(key)) continue;
    addedBuckets.push(bucket);
  }

  // Пропавшее могло превратиться в похожее — это «изменено», а не «пропало».
  for (const bucket of missing) {
    const key = `${bucket.kind}|${bucket.normalized}`;
    const item = items.get(key);
    if (!item) continue;
    const candidate = addedBuckets.find(
      (candidateBucket) =>
        !consumed.has(`${candidateBucket.kind}|${candidateBucket.normalized}`) &&
        candidateBucket.kind === bucket.kind &&
        isSimilar(bucket.normalized, candidateBucket.normalized),
    );
    if (candidate) {
      consumed.add(`${candidate.kind}|${candidate.normalized}`);
      item.status = "changed";
      item.replacement = candidate.value;
    }
  }

  for (const bucket of addedBuckets) {
    const key = `${bucket.kind}|${bucket.normalized}`;
    if (consumed.has(key)) continue;
    items.set(key, {
      value: bucket.value,
      normalized: bucket.normalized,
      countIn: 0,
      countOut: bucket.count,
      status: "added",
    });
    kindByKey.set(key, bucket.kind);
  }

  const byGroup = new Map<FactGroup["id"], FactItem[]>();
  for (const [key, item] of items) {
    const kind = kindByKey.get(key) ?? "term";
    const groupId = GROUP_BY_KIND[kind];
    const list = byGroup.get(groupId) ?? [];
    list.push(item);
    byGroup.set(groupId, list);
  }

  const groups: FactGroup[] = [];
  let issues = 0;

  for (const id of GROUP_ORDER) {
    const groupItems = byGroup.get(id);
    if (!groupItems || groupItems.length === 0) continue;
    groupItems.sort((a, b) => issueRank(a) - issueRank(b) || a.value.localeCompare(b.value, "ru"));
    const hasIssue = groupItems.some((item) => item.status !== "kept");
    if (hasIssue) issues += groupItems.filter((item) => item.status !== "kept").length;
    groups.push({
      id,
      label: factLabels.groupLabels[id],
      status: hasIssue ? "warn" : "ok",
      items: groupItems,
    });
  }

  const flagged = new Set<string>();
  const changedTo = new Set<string>();
  for (const item of items.values()) {
    if (item.status === "added") flagged.add(item.normalized);
    if (item.status === "changed" && item.replacement) {
      const normalizedReplacement = outputEntities.find(
        (entity) => entity.value === item.replacement,
      )?.normalized;
      if (normalizedReplacement) changedTo.add(normalizedReplacement);
    }
  }
  for (const value of changedTo) flagged.add(value);

  // Подсветка: позиции в результате для добавленных и изменённых сущностей.
  const highlights: FactHighlight[] = [];
  const seen = new Set<string>();
  for (const entity of outputEntities) {
    const key = `${entity.start}:${entity.end}`;
    if (seen.has(key)) continue;
    if (flagged.has(entity.normalized)) {
      seen.add(key);
      highlights.push({ start: entity.start, end: entity.end, normalized: entity.normalized });
    }
  }

  return {
    groups,
    hasCritical: issues > 0,
    highlights: highlights.sort((a, b) => a.start - b.start),
    entitiesChecked: inputEntities.length,
    issues,
  };
}
