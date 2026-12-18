import type { BadgeKey } from '../constants/navigation';
import { db } from '../services/db';
import { isResourceLoaded } from '../services/hydrate';
import { useStore } from '../utils/store';

/** Live counts for sidebar badges, using server nav-counts and live loaded stores. */
export function useNavCounts(): Record<BadgeKey, number> {
  const navCounts = useStore(db.navCounts);
  const live = useStore(db.liveSessions);
  const numbers = useStore(db.numberChanges);
  const deletions = useStore(db.deletions);
  const banks = useStore(db.bankChanges);
  const pooja = useStore(db.poojaOrders);
  const store = useStore(db.storeOrders);
  const support = useStore(db.support);
  const pending = <T extends { status: string }>(rows: T[]) => rows.filter((r) => r.status === 'Pending').length;
  return {
    live: isResourceLoaded('liveSessions') ? live.length : navCounts.live,
    approvals: isResourceLoaded('approvals') ? pending(numbers) + pending(deletions) + pending(banks) : navCounts.approvals,
    pooja: isResourceLoaded('poojaOrders') ? pooja.filter((p) => p.status === 'New').length : navCounts.pooja,
    store: isResourceLoaded('storeOrders') ? store.filter((o) => o.status === 'To ship').length : navCounts.store,
    support: isResourceLoaded('support') ? support.filter((s) => s.status === 'Open' && s.fromKind === 'user').length : navCounts.support,
  };
}
