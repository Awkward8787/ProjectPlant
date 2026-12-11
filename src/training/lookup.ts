import type { Confidence, HtstTag } from "../plant/types.ts";
import type { PlantReadPort } from "./port.ts";

export interface TagInterlock {
  text: string;
  source: string;
  confidence: Confidence;
  doubt?: string;
}

export interface TagLookupResult {
  id: string;
  tag: string;
  function: string;
  functionSource: string;
  functionConfidence: Confidence;
  interlocks: TagInterlock[];
  source: string;
  confidence: Confidence;
  doubt?: string;
  specTable: string;
  specTableSource: string;
  specTableConfidence: Confidence;
  pid404Match: string;
  pid404Source: string;
  pid404Confidence: Confidence;
}

const INTERLOCK = /de-energiz|\btrips\b|e-stop/i;

function tokensFor(tag: string): string[] {
  const tokens = [tag];
  const match = /^([A-Z]+)-40404-(\d+)$/.exec(tag);
  if (!match) return tokens;
  const kind = match[1];
  const num = match[2];
  if (!kind || !num) return tokens;
  tokens.push(`${kind}-${num}`);
  const trimmed = num.replace(/^0+/, "");
  if (trimmed.length > 0 && trimmed !== num) tokens.push(`${kind}-${trimmed}`);
  return tokens;
}

function mentions(text: string, tag: string): boolean {
  return tokensFor(tag).some((token) => {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`\\b${escaped}\\b`).test(text);
  });
}

function interlockFrom(tag: HtstTag): TagInterlock | undefined {
  if (!INTERLOCK.test(tag.function.value)) return undefined;
  return {
    text: tag.function.value,
    source: tag.function.citation.source,
    confidence: tag.function.citation.confidence,
    doubt: tag.function.citation.doubt,
  };
}

export function lookupTag(port: PlantReadPort, query: string): TagLookupResult | undefined {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) return undefined;
  const all = port.tags();
  const found = all.find(
    (item) => item.id.toLowerCase() === needle || item.tag.value.toLowerCase() === needle,
  );
  if (!found) return undefined;

  const interlocks: TagInterlock[] = [];
  const own = interlockFrom(found);
  if (own) interlocks.push(own);
  for (const other of all) {
    if (other.id === found.id) continue;
    if (!mentions(other.function.value, found.tag.value)) continue;
    const linked = interlockFrom(other);
    if (!linked) continue;
    if (interlocks.some((item) => item.text === linked.text && item.source === linked.source)) continue;
    interlocks.push(linked);
  }

  return {
    id: found.id,
    tag: found.tag.value,
    function: found.function.value,
    functionSource: found.function.citation.source,
    functionConfidence: found.function.citation.confidence,
    interlocks,
    source: found.tag.citation.source,
    confidence: found.tag.citation.confidence,
    doubt: found.tag.citation.doubt,
    specTable: found.specTable.value,
    specTableSource: found.specTable.citation.source,
    specTableConfidence: found.specTable.citation.confidence,
    pid404Match: found.pid404Match.value,
    pid404Source: found.pid404Match.citation.source,
    pid404Confidence: found.pid404Match.citation.confidence,
  };
}

export function searchTags(port: PlantReadPort, query: string): TagLookupResult[] {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) return [];
  return port
    .tags()
    .filter((item) => {
      const haystack = `${item.tag.value} ${item.function.value}`.toLowerCase();
      return haystack.includes(needle);
    })
    .map((item) => lookupTag(port, item.id))
    .filter((item): item is TagLookupResult => item !== undefined);
}
