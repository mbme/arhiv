/* oxlint-disable typescript/no-floating-promises */

import '../../utils/test-env-setup';

import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { APIRequest, APIResponse, DocumentId, DocumentLockKey } from '../../dto';
import { useLockDocument } from './useLockDocument';

afterEach(cleanup);

it('releases a lock granted after the editor unmounts exactly once', async ({ mock }) => {
  const id = 'note' as DocumentId;
  const lockKey = 'late-lock' as DocumentLockKey;
  let grantLock!: (response: Response) => void;
  const acquisition = new Promise<Response>((resolve) => {
    grantLock = resolve;
  });
  const requests: APIRequest[] = [];

  mock.method(globalThis, 'fetch', (_input: RequestInfo | URL, init?: RequestInit) => {
    const body = init?.body;
    assert(typeof body === 'string');
    const request = JSON.parse(body) as APIRequest;
    requests.push(request);
    if (request.typeName === 'LockDocument') {
      return acquisition;
    }
    assert.equal(request.typeName, 'UnlockDocument');
    return Promise.resolve(Response.json({ typeName: 'UnlockDocument' } satisfies APIResponse));
  });

  const { unmount } = renderHook(() => useLockDocument(id, true));
  const acquireRequest = { typeName: 'LockDocument', id } satisfies APIRequest;
  unmount();
  assert.deepEqual(requests, [acquireRequest]);

  await act(async () => {
    grantLock(Response.json({ typeName: 'LockDocument', lockKey } satisfies APIResponse));
    await acquisition;
  });

  assert.deepEqual(requests, [acquireRequest, { typeName: 'UnlockDocument', id, lockKey }]);
});
