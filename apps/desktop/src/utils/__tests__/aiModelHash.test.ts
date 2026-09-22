import { describe, it, expect } from 'vitest';
import type { IrModel } from '@ultimate-tricki/types';
import { compileGraphToIr } from '@/utils/aiBuilderCompile';
import { hashIrJson, serializeIr } from '@/utils/aiModelHash';
import { graph, node, toOutput } from './aiBuilderFixtures';

// Same bytes hashed by the SQL side (encode(sha256(convert_to(x,'UTF8')),'hex')),
// verified against a real PostgreSQL when the migration was written. Non-ASCII on
// purpose: client (TextEncoder) and server (convert_to UTF8) must agree on UTF-8.
const VECTOR_JSON =
  '{"version":1,"name":"Ñandú ✓","signed_by":{"user_id":"11111111-1111-1111-1111-111111111111","display_name":"Ana"},"root":"random_move_1","nodes":[{"id":"random_move_1","type":"random_move"}],"edges":[]}';
const VECTOR_HASH = '6d05c673ebbebbb4e88268e34430ecd8bc4e47937d33db3ae1a6c35a35ba0218';

describe('hashIrJson', () => {
  it('matches the SHA-256 test vector for "abc"', async () => {
    expect(await hashIrJson('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('matches the SHA-256 of the empty string', async () => {
    expect(await hashIrJson('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });

  it('hashes the UTF-8 bytes of a signed IR (same value the server computes)', async () => {
    expect(await hashIrJson(VECTOR_JSON)).toBe(VECTOR_HASH);
  });

  it('changes when any byte changes', async () => {
    expect(await hashIrJson(VECTOR_JSON.replace('Ana', 'Ann'))).not.toBe(VECTOR_HASH);
  });
});

describe('serializeIr', () => {
  const signedBy = { user_id: '11111111-1111-1111-1111-111111111111', display_name: 'Ana' };
  const compileSigned = (name: string): IrModel => {
    const result = compileGraphToIr(
      graph([node('random_move_1', 'random_move')], [toOutput('random_move_1')]),
      { name, signedBy },
    );
    if (!result.ok) throw new Error('fixture must compile');
    return result.ir;
  };

  it('is the exact JSON of the compiler output, with a fixed key order', () => {
    expect(serializeIr(compileSigned('Ñandú ✓'))).toBe(VECTOR_JSON);
  });

  it('is stable: compiling the same graph twice yields byte-identical JSON and hash', async () => {
    const a = serializeIr(compileSigned('Ñandú ✓'));
    const b = serializeIr(compileSigned('Ñandú ✓'));
    expect(a).toBe(b);
    expect(await hashIrJson(a)).toBe(await hashIrJson(b));
  });
});
