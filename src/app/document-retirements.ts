import type {BoardState, DocumentRetirement, Workspace} from './models.ts';
import {indexTaskInformation} from './document-data.ts';

const validId = (value: unknown, limit: number): value is string => typeof value === 'string' && !!value.trim() && value.length <= limit;

function retiredLinks(retirements: readonly DocumentRetirement[]): Map<string, string> {
  const ids = new Map<string, string>();
  for (const source of retirements) for (const id of source.linkIds) {
    const previous = ids.get(id);
    if (previous !== undefined && previous !== source.id) throw new Error('文件移除標記與來源識別不一致，原有資料保留。');
    ids.set(id, source.id);
  }
  return ids;
}

export function readDocumentRetirements(value: unknown, board: BoardState): DocumentRetirement[] | null {
  if (!Array.isArray(value) || !value.length || value.length > 100000) return null;
  const sourceIds = new Set<string>(), linkIds = new Set<string>(), records: DocumentRetirement[] = [];
  for (const record of value) {
    if (!record || !validId(record.id, 3000) || sourceIds.has(record.id) || !Array.isArray(record.linkIds) || record.linkIds.length > 500000 - linkIds.size) return null;
    sourceIds.add(record.id);
    for (const id of record.linkIds) {
      if (!validId(id, 200) || linkIds.has(id)) return null;
      linkIds.add(id);
    }
    records.push({id: record.id, linkIds: [...record.linkIds]});
  }
  if (board.documentLinks?.some(link => linkIds.has(link.id))) return null;
  const linkedSources = new Set(board.documentLinks?.map(link => link.documentId));
  if (board.documentSources?.some(source => sourceIds.has(source.id) && !linkedSources.has(source.id))) return null;
  return records;
}

export function mergeDocumentRetirements(groups: readonly (readonly DocumentRetirement[])[]): DocumentRetirement[] {
  const sources = new Map<string, Set<string>>();
  for (const group of groups) for (const source of group) {
    const links = sources.get(source.id) ?? new Set<string>();
    source.linkIds.forEach(id => links.add(id)); sources.set(source.id, links);
  }
  const records = [...sources.keys()].sort().map(id => ({id, linkIds: [...sources.get(id)!].sort()}));
  retiredLinks(records);
  return records;
}

/** Suppress observed additions while keeping genuinely new links to the same source. */
export function applyDocumentRetirements<T extends BoardState>(board: T, retirements: DocumentRetirement[]): T {
  if (!retirements.length) return board;
  const sourceIds = new Set(retirements.map(source => source.id)), linkIds = retiredLinks(retirements);
  const documentLinks = (board.documentLinks ?? []).filter(link => {
    const source = linkIds.get(link.id);
    if (source !== undefined && source !== link.documentId) throw new Error('文件移除標記與來源識別不一致，原有資料保留。');
    return source === undefined;
  });
  const linkedSources = new Set(documentLinks.map(link => link.documentId)), activeSources = new Map<string, Set<string>>();
  for (const link of documentLinks) {
    if (link.removed || !sourceIds.has(link.documentId)) continue;
    const active = activeSources.get(link.taskId) ?? new Set<string>();
    active.add(link.documentId); activeSources.set(link.taskId, active);
  }
  const documentDetails = (board.documentDetails ?? []).flatMap(detail => {
    if (!sourceIds.has(detail.documentId)) return [detail];
    const remaining = detail.linkIds.filter(id => !linkIds.has(id));
    return remaining.length ? [{...detail, linkIds: remaining}] : [];
  });
  const originalOrders = board.documentOrders ?? [...indexTaskInformation(board)].map(([id, items]) => ({id, documentIds: items.map(item => item.documentId)}));
  const documentOrders = originalOrders.flatMap(order => {
    const documentIds = order.documentIds.filter(id => !sourceIds.has(id) || activeSources.get(order.id)?.has(id));
    if (documentIds.length === order.documentIds.length) return [order];
    return documentIds.length ? [{...order, documentIds}] : [];
  });
  return {...board, version: 9, documentRetirements: retirements, documentLinks, documentDetails, documentOrders,
    documentSources: (board.documentSources ?? []).filter(source => !sourceIds.has(source.id) || linkedSources.has(source.id)),
    completionEvents: board.completionEvents ?? [], taskLinks: board.taskLinks ?? []};
}

export function indexDocumentRetirements(workspaces: readonly Workspace[]): Map<string, DocumentRetirement[]> {
  const groups = new Map<string, DocumentRetirement[][]>();
  for (const {id, documentRetirements} of workspaces) {
    if (!documentRetirements?.length) continue;
    const collections = groups.get(id) ?? [];
    collections.push(documentRetirements); groups.set(id, collections);
  }
  return new Map([...groups].map(([id, records]) => [id, mergeDocumentRetirements(records)]));
}
