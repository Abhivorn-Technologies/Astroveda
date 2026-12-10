import { Tabs } from '../../components/common/Controls';
import { navigate } from '../../routes/router';

type Key = '/content/videos' | '/content/partner-videos' | '/content/banners' | '/content/horoscope';

/** "Content tabs" shared by A17, A32, A33 and A34. */
export function ContentTabs({ current }: { current: Key }) {
  return (
    <Tabs<Key>
      ariaLabel="Content sections"
      value={current}
      onChange={(k) => navigate(k)}
      items={[
        { key: '/content/videos', label: 'User app videos' },
        { key: '/content/partner-videos', label: 'Partner app videos' },
        { key: '/content/banners', label: 'Home banners' },
        { key: '/content/horoscope', label: 'Horoscope' },
      ]}
    />
  );
}
