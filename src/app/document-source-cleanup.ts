import type {BoardHistoryEntry} from './board-history.ts';
import type {DocumentRetirement, Workspace} from './models.ts';
import {applyDocumentRetirements, mergeDocumentRetirements} from './document-retirements.ts';

export interface DocumentCleanupCandidate {
  workspaceId: string;
  workspaceName: string;
  documentId: string;
  name: string;
  reasons: string[];
  retirementReasons: string[];
  linkIds: string[];
}
export interface DocumentRetirementContext {
  generation: string;
  sources: Pick<DocumentCleanupCandidate, 'workspaceId' | 'documentId' | 'linkIds'>[];
}
const HISTORY = '復原／重做紀錄', DRAFT = '草稿或待接續的文件建立', OTHER = '其他工作空間的關聯', EVENT = '關聯與移除事件';
/** Safe cleanup keeps all events; retirement can compact only unrestorable removals. */
export function documentCleanupCandidates(workspaces: readonly Workspace[], history: readonly BoardHistoryEntry[], pending: ReadonlySet<string>): DocumentCleanupCandidate[] {
  const snapshots = history.flatMap(entry => [entry.before, entry.after]);
  const historyIds = new Set(snapshots.flatMap(board => board.documentSources?.map(source => source.id) ?? []));
  const restorable = new Set(snapshots.flatMap(board => board.documentLinks?.filter(link => !link.removed).map(link => link.documentId) ?? []));
  type Use = {active: boolean; referenced: boolean; holds: Set<string>; linkIds: string[]};
  const references = new Map<string, Set<string>>(), retained = new Map<string, Set<string>>(), boards = new Map<string, Map<string, Use>>();
  const reference = (index: Map<string, Set<string>>, id: string, workspaceId: string) => {
    const ids = index.get(id) ?? new Set<string>();
    ids.add(workspaceId); index.set(id, ids);
  };
  for (const workspace of workspaces) {
    const tasks = new Map(workspace.tasks.map(task => [task.id, task])), conflicts = new Set(workspace.taskConflicts?.map(conflict => conflict.id)), indexed = new Map<string, Use>();
    const record = (id: string) => {
      const use = indexed.get(id) ?? {active: false, referenced: false, holds: new Set<string>(), linkIds: []};
      indexed.set(id, use); return use;
    };
    for (const link of workspace.documentLinks ?? []) {
      const item = record(link.documentId), task = tasks.get(link.taskId);
      if (!link.removed) {
        if (task && !task.deletedAt) item.active = true;
        else item.holds.add(task?.deletedAt ? '垃圾桶中的任務' : '仍可還原的文件關聯');
      } else item.linkIds.push(link.id);
      if (conflicts.has(link.taskId)) item.holds.add('任務衝突候選');
      item.referenced = true;
      reference(references, link.documentId, workspace.id);
      if (!link.removed || conflicts.has(link.taskId)) reference(retained, link.documentId, workspace.id);
    }
    for (const detail of workspace.documentDetails ?? []) record(detail.documentId).referenced = true;
    for (const order of workspace.documentOrders ?? []) for (const id of order.documentIds) {
      const item = record(id);
      item.referenced = true;
      if (conflicts.has(order.id)) item.holds.add('任務衝突候選');
    }
    boards.set(workspace.id, indexed);
  }
  const results: DocumentCleanupCandidate[] = [];
  for (const workspace of workspaces) for (const source of workspace.documentSources ?? []) {
    const use = boards.get(workspace.id)?.get(source.id); if (use?.active) continue;
    const reasons = [...use?.holds ?? []], retirementReasons = [...reasons];
    if (use?.referenced) reasons.push(EVENT);
    if (historyIds.has(source.id)) reasons.push(HISTORY);
    if (restorable.has(source.id)) retirementReasons.push(HISTORY);
    if (pending.has(source.id)) {reasons.push(DRAFT); retirementReasons.push(DRAFT);}
    if ([...references.get(source.id) ?? []].some(id => id !== workspace.id)) reasons.push(OTHER);
    if ([...retained.get(source.id) ?? []].some(id => id !== workspace.id)) retirementReasons.push(OTHER);
    results.push({workspaceId: workspace.id, workspaceName: workspace.name, documentId: source.id, name: source.name, reasons, retirementReasons, linkIds: use?.linkIds.sort() ?? []});
  }
  return results;
}

export function prepareDocumentRetirement(candidates: readonly DocumentCleanupCandidate[], generation: string): DocumentRetirementContext {
  return {generation, sources: candidates.filter(item => !item.retirementReasons.length)
    .map(({workspaceId, documentId, linkIds}) => ({workspaceId, documentId, linkIds: [...linkIds]}))};
}

export function compactDocumentSources(workspaces: Workspace[], candidates: readonly DocumentCleanupCandidate[], context: DocumentRetirementContext) {
  const key = (source: DocumentRetirementContext['sources'][number]) => JSON.stringify([source.workspaceId, source.documentId, source.linkIds]);
  const requested = new Set(context.sources.map(key));
  const allowed = candidates.filter(item => !item.retirementReasons.length && requested.has(key(item)));
  if (!allowed.length) throw new Error('來源或保留條件已更新，請重新查看退役範圍。');
  const additions = new Map<string, DocumentRetirement[]>();
  for (const item of allowed) {
    const sources = additions.get(item.workspaceId) ?? [];
    sources.push({id: item.documentId, linkIds: item.linkIds}); additions.set(item.workspaceId, sources);
  }
  return {
    retired: allowed.length, compressed: allowed.reduce((sum, item) => sum + item.linkIds.length, 0),
    workspaces: workspaces.map(workspace => {
      const sources = additions.get(workspace.id);
      return sources ? applyDocumentRetirements(workspace, mergeDocumentRetirements([workspace.documentRetirements ?? [], sources])) : workspace;
    })
  };
}
