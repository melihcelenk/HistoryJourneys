import { useMemo } from 'react';
import { type EndpointSlot, useAppStore } from '../app/store';
import { routableFigures } from '../domain/routeEngine';

export const NO_ROUTE_HINT = 'Bu figüre giden bir rota yok';

/**
 * The figures that may be chosen for one end of the journey, given the other end; null when all may. A start that is
 * changed is free as well: a destination it has no route to is let go (setEndpoint in app/store.ts).
 */
export function useRoutableFigures(slot: EndpointSlot): Set<string> | null {
  const world = useAppStore((state) => state.world);
  const from = useAppStore((state) => state.from);
  const to = useAppStore((state) => state.to);
  return useMemo(() => {
    if (!world) return null;
    if (slot === 'to') return from ? routableFigures(world, from, 'from') : null;
    return to && !from ? routableFigures(world, to, 'to') : null;
  }, [world, slot, from, to]);
}
