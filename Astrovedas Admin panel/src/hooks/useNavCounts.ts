import type { BadgeKey } from '../constants/navigation';
import { db } from '../services/db';
import { useStore } from '../utils/store';

/** Live counts for sidebar badges, derived from the mock stores. */
export function useNavCounts(): Record<BadgeKey, number> {
  const live = useStore(db.liveSessions);
  const numbers = useStore(db.numberChanges);
  const deletions = useStore(db.deletions);
  const banks = useStore(db.bankChanges);
  const pooja = useStore(db.poojaOrders);
  const store = useStore(db.storeOrders);
  const support = useStore(db.support);
  const pending = <T extends { status: string }>(rows: T[]) => rows.filter((r) => r.status === 'Pending').length;
  return {
    live: live.length,
    approvals: pending(numbers) + pending(deletions) + pending(banks),
    pooja: pooja.filter((p) => p.status === 'New').length,
    store: store.filter((o) => o.status === 'To ship').length,
    support: support.filter((s) => s.status === 'Open' && s.fromKind === 'user').length,
  };
}
