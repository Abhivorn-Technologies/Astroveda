import { Tabs } from '../../components/common/Controls';
import { navigate } from '../../routes/router';
import type { Remedy } from '../../types';

type Key = '/remedies' | '/remedies/suggested' | '/remedies/orders';

/** The three tabs shared by A14, A42 and A43. */
export function RemediesTabs({ current, count }: { current: Key; count: number }) {
  return (
    <Tabs<Key>
      ariaLabel="Remedies sections"
      value={current}
      onChange={(k) => navigate(k)}
      items={[
        { key: '/remedies', label: `Pooja list · ${count}` },
        { key: '/remedies/suggested', label: 'Suggested by astrologers' },
        { key: '/remedies/orders', label: 'Remedy orders' },
      ]}
    />
  );
}

export const MODE_LABEL: Record<Remedy['mode'], string> = {
  Online: 'Online · live video',
  'At home': 'At home · pandit visits',
  Both: 'Online or at home',
};
