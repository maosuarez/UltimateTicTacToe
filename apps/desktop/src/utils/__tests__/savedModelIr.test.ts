import { describe, expect, it } from 'vitest';
import { IR_VERSION } from '@ultimate-tricki/types';
import type { LocalModel } from '@/types/localModel.types';
import { createDemoModel } from '@/utils/aiBuilderGraph';
import { serializeIr } from '@/utils/aiModelHash';
import { ownSavedModels, parseSavedIr } from '@/utils/savedModelIr';

const saved = (id: string, userId: string | null): LocalModel => {
  const ir = createDemoModel(`Model ${id}`);
  const signed = userId === null ? ir : { ...ir, signed_by: { user_id: userId, display_name: 'U' } };
  return { id, name: signed.name, hash: id, savedAt: '2026-09-23T00:00:00Z', irJson: serializeIr(signed), registeredRemotely: false };
};

describe('parseSavedIr', () => {
  it('reads a serialized model, migrated to the current version', () => {
    const ir = createDemoModel('Mine');
    expect(parseSavedIr(serializeIr(ir))).toEqual({ ...ir, version: IR_VERSION });
  });

  it('rejects invalid JSON and non-model shapes', () => {
    expect(parseSavedIr('{nope')).toBeNull();
    expect(parseSavedIr('null')).toBeNull();
    expect(parseSavedIr(JSON.stringify({ version: 99, name: 'x', root: 'a', nodes: [], edges: [] }))).toBeNull();
    expect(parseSavedIr(JSON.stringify({ version: 1, name: 'x', root: 'a', nodes: {} , edges: [] }))).toBeNull();
  });

  it('rejects a model that uses a removed black-box block', () => {
    const removed = { version: 1, name: 'x', root: 'a', nodes: [{ id: 'a', type: 'win_or_block' }], edges: [] };
    expect(parseSavedIr(JSON.stringify(removed))).toBeNull();
  });
});

describe('ownSavedModels', () => {
  it('keeps unsigned drafts and models signed by the current user only', () => {
    const models = [saved('a', 'me'), saved('b', 'other'), saved('c', null)];
    expect(ownSavedModels(models, 'me').map((m) => m.id)).toEqual(['a', 'c']);
    expect(ownSavedModels(models, null).map((m) => m.id)).toEqual(['c']);
  });
});
