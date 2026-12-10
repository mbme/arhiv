import { createContext, useCallback, useContext, useState } from 'react';
import type { DocumentType } from '../dto';
import { Card, CardId } from './CardsController';

type CardTarget = {
  title: string;
  documentType?: DocumentType;
  element: HTMLDivElement;
};

export type OpenCard = {
  id: CardId;
  target: CardTarget | undefined;
};

type RegisterTarget = (id: CardId, target: CardTarget) => () => void;

export const RegisterCardTarget = createContext<RegisterTarget | null>(null);

/** Pair the controller's ordered cards with the titles and elements available from mounted cards. */
export function useOpenCards(cards: Card[]) {
  const [targets, setTargets] = useState<ReadonlyMap<CardId, CardTarget>>(() => new Map());
  const register = useCallback<RegisterTarget>((id, target) => {
    setTargets((current) => new Map(current).set(id, target));
    return () => {
      setTargets((current) => {
        const next = new Map(current);
        next.delete(id);
        return next;
      });
    };
  }, []);

  const openCards: OpenCard[] = cards.map(({ id }) => ({ id, target: targets.get(id) }));
  return { openCards, register };
}

/** Register a card's navigation target for the lifetime of its rendered shell. */
export function useCardTarget(id: CardId, title: string, documentType?: DocumentType) {
  const register = useContext(RegisterCardTarget);
  if (!register) {
    throw new Error('Card target registration is missing');
  }

  return useCallback(
    (element: HTMLDivElement | null) => {
      if (element) {
        return register(id, { title, documentType, element });
      }
    },
    [id, title, documentType, register],
  );
}
