import { useEffect, useState } from 'react';
import { DocumentId, DocumentLockKey } from '../../dto';
import { rpc } from '../../utils/network';

/** Acquire a server lock for this editor and release it when the edit ends. */
export function useLockDocument(id: DocumentId, lock: boolean) {
  const [lockKey, setLockKey] = useState<DocumentLockKey | null>(null);
  const [error, setError] = useState<unknown>();

  useEffect(() => {
    if (!lock || error) {
      return;
    }

    let ownedKey: DocumentLockKey | null = null;
    let editing = true;
    const unlock = (key: DocumentLockKey) => {
      void rpc({ typeName: 'UnlockDocument', id, lockKey: key }).catch((e: unknown) => {
        console.error(`Failed to unlock document ${id}`, e);
      });
    };

    void rpc({ typeName: 'LockDocument', id }).then(
      ({ lockKey: key }) => {
        if (!editing) {
          unlock(key);
          return;
        }
        ownedKey = key;
        setLockKey(key);
      },
      (e: unknown) => {
        if (editing) {
          console.error(`Failed to lock document ${id}`, e);
          setError(e);
        }
      },
    );

    return () => {
      editing = false;
      setLockKey(null);
      if (ownedKey) {
        unlock(ownedKey);
      }
    };
  }, [id, lock, error]);

  return {
    lockKey,
    lockError: error,
    resetLockError: () => {
      setError(undefined);
    },
  };
}
