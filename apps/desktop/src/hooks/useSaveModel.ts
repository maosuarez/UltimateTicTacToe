// useSaveModel.ts — the builder's Save action: compile the canvas signed with
// the current Supabase user, then hand it to localModelsStore.saveModel
// (hash -> local copy -> server registration). The flow is exposed as plain
// async functions (never throw, always resolve to a SaveStatus) so it can be
// tested without rendering; the hook only keeps the last status for the toolbar.

import { useCallback, useRef, useState } from 'react';
import { useAiBuilderStore } from '@/stores/aiBuilderStore';
import { useLocalModelsStore } from '@/stores/localModelsStore';
import type { SaveModelOutcome } from '@/stores/localModelsStore';
import { useUserStore } from '@/stores/userStore';
import type { BuilderEdge, BuilderNode, IssueParams } from '@/types/aiBuilder.types';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';
import { compileGraphToIr } from '@/utils/aiBuilderCompile';
import { resolveSigner } from '@/utils/aiModelSigner';

export type SaveStatus =
  | { kind: 'idle' }
  | { kind: 'saving' }
  /** Nothing was saved; `message` says what the user must do (English; screens translate `key`). */
  | { kind: 'blocked'; message: string; key: string; params?: IssueParams }
  | { kind: 'registered'; modelName: string }
  /** Saved on this device but NOT registered with the server; `retry` with `modelId`. */
  | { kind: 'local_only'; modelId: string; modelName: string; reason: string }
  | { kind: 'failed'; message: string; error: ErrorKey };

const IDLE: SaveStatus = { kind: 'idle' };

/**
 * What a save covers: model name, blocks, their parameters and the wiring.
 * Positions, selection and viewport are left out, so dragging a block does not
 * make a finished save look stale.
 */
export function canvasKey(canvas: { modelName: string; nodes: BuilderNode[]; edges: BuilderEdge[] }): string {
  return JSON.stringify([
    canvas.modelName,
    canvas.nodes.map((n) => [n.id, n.kind, n.params]),
    canvas.edges.map((e) => [e.source, e.target, e.targetHandle]),
  ]);
}

/** A save result is remembered together with the canvas it was made for. */
export interface StatusResult {
  status: SaveStatus;
  key: string;
}

/** The result of a finished save is hidden as soon as the canvas is edited; an in-flight save always shows. */
export function visibleStatus(result: StatusResult, currentKey: string): SaveStatus {
  return result.status.kind === 'saving' || result.key === currentKey ? result.status : IDLE;
}

function toStatus(outcome: SaveModelOutcome): SaveStatus {
  return outcome.status === 'registered'
    ? { kind: 'registered', modelName: outcome.model.name }
    : { kind: 'local_only', modelId: outcome.model.id, modelName: outcome.model.name, reason: outcome.reason };
}

function failure(err: unknown): SaveStatus {
  console.error('[useSaveModel] save failed:', err);
  return { kind: 'failed', message: err instanceof Error ? err.message : String(err), error: errorKeyOf(err) };
}

/** Signs and saves the model currently on the canvas. */
export async function saveCurrentModel(): Promise<SaveStatus> {
  const { session, profile, guestName } = useUserStore.getState();
  const signer = resolveSigner(session, profile, guestName);
  if (signer === null) {
    return session
      ? { kind: 'blocked', message: 'Your profile is still loading. Try saving again in a moment.', key: 'builder.actions.profileLoading' }
      : { kind: 'blocked', message: 'Sign in to save your model. You can still play against it without an account.', key: 'builder.actions.signInToSave' };
  }

  const { nodes, edges, modelName } = useAiBuilderStore.getState();
  const result = compileGraphToIr({ nodes, edges }, { name: modelName, signedBy: signer });
  if (!result.ok) {
    const first = result.errors[0];
    return first
      ? { kind: 'blocked', message: first.message, key: first.key ?? 'builder.issues.fixToSave', ...(first.params === undefined ? {} : { params: first.params }) }
      : { kind: 'blocked', message: 'Fix the issues below to save.', key: 'builder.issues.fixToSave' };
  }

  try {
    return toStatus(await useLocalModelsStore.getState().saveModel(result.ir));
  } catch (err) {
    return failure(err);
  }
}

/** Registers a model that was saved locally but not registered. */
export async function retryModelRegistration(modelId: string): Promise<SaveStatus> {
  try {
    return toStatus(await useLocalModelsStore.getState().retryRegistration(modelId));
  } catch (err) {
    return failure(err);
  }
}

export function useSaveModel(): { status: SaveStatus; save: () => Promise<void>; retry: () => Promise<void> } {
  const [result, setResult] = useState<StatusResult>({ status: IDLE, key: '' });
  const currentKey = useAiBuilderStore((s) => canvasKey(s));
  const status = visibleStatus(result, currentKey);
  const busy = useRef(false);

  const run = useCallback(async (action: () => Promise<SaveStatus>) => {
    if (busy.current) return;
    busy.current = true;
    // Keyed to the canvas as it was when the save started: an edit while saving makes the result stale.
    const key = canvasKey(useAiBuilderStore.getState());
    setResult({ status: { kind: 'saving' }, key });
    try {
      setResult({ status: await action(), key });
    } finally {
      busy.current = false;
    }
  }, []);

  const save = useCallback(() => run(saveCurrentModel), [run]);
  const retry = useCallback(
    () => run(() => (status.kind === 'local_only' ? retryModelRegistration(status.modelId) : saveCurrentModel())),
    [run, status],
  );

  return { status, save, retry };
}
