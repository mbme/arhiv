import './test-env-setup';

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { subscribeToDocumentChanges } from '../documentChanges';
import type { DocumentId, FileUploadResult } from '../dto';
import { rpc, uploadAssets } from './network';

void test('RPC forwards the signal and logs the error response without logging the request', async (t) => {
  const password = 'sentinel-password';
  const { signal } = new AbortController();
  const debug = t.mock.method(console, 'debug', () => {});
  const error = t.mock.method(console, 'error', (..._args: unknown[]) => {});
  let requestCount = 0;
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    (..._args: Parameters<typeof globalThis.fetch>) =>
      Promise.resolve(
        ++requestCount === 1
          ? Response.json({ typeName: 'CreateArhiv' })
          : new Response('Arhiv already exists', { status: 400 }),
      ),
  );

  assert.deepEqual(await rpc({ typeName: 'CreateArhiv', password }, signal), {
    typeName: 'CreateArhiv',
  });
  await assert.rejects(rpc({ typeName: 'CreateArhiv', password }, signal), /API call failed: 400/);
  assert.equal(error.mock.callCount(), 1);
  assert.ok(error.mock.calls[0]?.arguments.includes('API call failed: 400\nArhiv already exists'));
  for (const call of fetch.mock.calls) {
    const [, options] = call.arguments;
    assert.equal(options?.signal, signal);
  }
  for (const call of [...debug.mock.calls, ...error.mock.calls]) {
    assert.ok(
      !JSON.stringify(call.arguments).includes(password),
      'credentials reached the console',
    );
    assert.ok(!call.arguments.some((arg: unknown) => String(arg).includes(password)));
  }
});

void test('multipart upload publishes created assets even when a later file fails', async (t) => {
  const id = 'created-asset' as DocumentId;
  const partialResult = { ids: [id], error: 'Second file failed' } satisfies FileUploadResult;
  const notifications: ReadonlySet<DocumentId>[] = [];
  t.after(subscribeToDocumentChanges((ids) => notifications.push(ids)));
  t.mock.method(console, 'debug', () => {});
  t.mock.method(globalThis, 'fetch', () => Promise.resolve(Response.json(partialResult)));

  const result = await uploadAssets([new File(['a'], 'a.txt'), new File(['b'], 'b.txt')]);

  assert.deepEqual(notifications, [new Set([id])]);
  assert.deepEqual(result, partialResult);
});
