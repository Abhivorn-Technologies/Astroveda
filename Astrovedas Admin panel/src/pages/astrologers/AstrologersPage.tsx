import { useState } from 'react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { SearchInput, Tabs, WarningBanner } from '../../components/common/Controls';
import { KpiCard, KpiRow } from '../../components/common/KpiCard';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill } from '../../components/common/Pill';
import { DataTable, TwoLine, Who } from '../../components/tables/DataTable';
import { DAILY_TARGET_MIN } from '../../constants/catalogue';
import { useToast } from '../../hooks/useToast';
import { navigate } from '../../routes/router';
import { db } from '../../services/db';
import type { Astrologer } from '../../types';
import { ASTRO_STATUS_TONE, formatHours } from '../../utils/astrologers';
import { downloadCSV } from '../../utils/csv';
import { formatINR, formatPartnerId, includesText } from '../../utils/format';
import { useStore } from '../../utils/store';
import styles from './Astrologers.module.css';

type Filter = 'all' | 'online' | 'offline' | 'paused' | 'flagged';

/** Figma: A05 Astrologers */
export default function AstrologersPage() {
  const toast = useToast();
  const astrologers = useStore(db.astrologers);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const match = (a: Astrologer, f: Filter) =>
    f === 'all' ||
    (f === 'online' && (a.status === 'Online' || a.status === 'In session')) ||
    (f === 'offline' && a.status === 'Offline') ||
    (f === 'paused' && a.status === 'Paused') ||
    (f === 'flagged' && !!a.alert);
  const count = (f: Filter) => astrologers.filter((a) => match(a, f)).length;

  const rows = astrologers.filter(
    (a) => match(a, filter) && includesText([a.name, a.id, formatPartnerId(a.id), a.mobile, a.mobile.replace(/\s/g, '')], query),
  );

  const online = astrologers.filter((a) => a.status === 'Online' || a.status === 'In session');
  const working = astrologers.filter((a) => a.status !== 'Paused');
  const avgHours = working.reduce((s, a) => s + a.hoursToday, 0) / Math.max(1, working.length) / 60;
  const below = working.filter((a) => a.hoursToday < DAILY_TARGET_MIN);
  const inactive = astrologers.filter((a) => a.alert?.startsWith('Inactive'));
  const flagged = count('flagged');

  const exportCSV = () => {
    downloadCSV(
      'astrologers.csv',
      ['Partner ID', 'Name', 'Mobile', 'Skills', 'Rate', 'Status', 'Hours today', '7-day avg', 'Last active', 'Dec earnings', 'Alert'],
      rows.map((a) => [a.id, a.name, a.mobile, a.skills.join(' / '), a.rate, a.status, formatHours(a.hoursToday), a.avg7, a.lastActive, a.decEarnings, a.alert ?? 'On track']),
    );
    toast.success(`${rows.length} astrologers exported.`);
  };

  return (
    <div className="stack">
      <PageHeader
        title="Astrologers"
        actions={
          <>
            <Button onClick={exportCSV}>Export</Button>
            <Button variant="primary" onClick={() => navigate('/astrologers/new')}>
              + Add astrologer
            </Button>
          </>
        }
      />

      <KpiRow cols={4}>
        <KpiCard label="Online now" value={online.length} valueTone="success" hint={`${astrologers.filter((a) => a.status === 'In session').length} in a session right now`} onClick={() => setFilter('online')} />
        <KpiCard label="Avg. hours today" value={`${avgHours.toFixed(1)} h`} hint="Target 4 h per astrologer per day" />
        <KpiCard label="Below 4 h today" value={below.length} valueTone="warning" hint={`${astrologers.filter((a) => a.alert?.includes('3 days')).length} of them for 3 days in a row`} />
        <KpiCard label="Inactive 3+ days" value={inactive.length} valueTone="danger" hint="No login and no sessions" onClick={() => setFilter('flagged')} />
      </KpiRow>

      {flagged > 0 && (
        <WarningBanner
          title={`${flagged} astrologers need attention`}
          body="Daily target is 4 hours online. Astrologers below it for 3 days, or inactive for 3 days, are flagged red."
          action={
            <Button size="md" variant="danger" onClick={() => setFilter(filter === 'flagged' ? 'all' : 'flagged')}>
              {filter === 'flagged' ? 'Show all' : 'Show flagged only'}
            </Button>
          }
        />
      )}

      <div className="row-wrap">
        <SearchInput value={query} onChange={setQuery} placeholder="Search astrologers by name, ID or mobile" width={320} />
        <Tabs<Filter>
          ariaLabel="Astrologer status"
          value={filter}
          onChange={setFilter}
          items={[
            { key: 'all', label: `All · ${count('all')}` },
            { key: 'online', label: `Online · ${count('online')}` },
            { key: 'offline', label: `Offline · ${count('offline')}` },
            { key: 'paused', label: `Paused · ${count('paused')}` },
            { key: 'flagged', label: `⚠ Flagged · ${flagged}`, danger: true },
          ]}
        />
      </div>

      <Card flush>
        <DataTable
          flush
          rows={rows}
          rowKey={(a) => a.id}
          minWidth={1080}
          onRowClick={(a) => navigate(`/astrologers/${a.id}`)}
          rowTone={(a) => (a.alert && a.alert !== 'Below 4 h today' ? 'danger' : undefined)}
          empty={{ title: 'No astrologers found', body: 'Try a different name, ID or filter.' }}
          footer={`Showing ${rows.length} of ${astrologers.length} · Hours count only time online (Chat or Call on). Updated every 5 min.`}
          columns={[
            { key: 'a', header: 'Astrologer', width: 230, render: (a) => <Who name={a.name} sub={`ID ${formatPartnerId(a.id)} · ${a.mobile}`} /> },
            { key: 's', header: 'Skill · Rate', width: 110, render: (a) => <TwoLine main={a.skills[0]} sub={`₹${a.rate}/min`} /> },
            { key: 'st', header: 'Status', width: 100, render: (a) => <Pill tone={ASTRO_STATUS_TONE[a.status]} dot>{a.status}</Pill> },
            {
              key: 'h',
              header: 'Hours today (target 4 h)',
              width: 170,
              render: (a) => (
                <div className={styles.hoursBar}>
                  <span className={a.hoursToday < DAILY_TARGET_MIN ? 'c-danger t-strong' : 't-strong'}>{formatHours(a.hoursToday)}</span>
                  <span className={styles.track} aria-hidden>
                    <span
                      className={a.hoursToday < DAILY_TARGET_MIN ? styles.below : undefined}
                      style={{ width: `${Math.min(100, (a.hoursToday / DAILY_TARGET_MIN) * 100)}%` }}
                    />
                  </span>
                </div>
              ),
            },
            { key: 'avg', header: '7-day avg', width: 90, render: (a) => `${a.avg7} h` },
            { key: 'la', header: 'Last active', width: 120, render: (a) => a.lastActive },
            { key: 'e', header: 'Dec earnings', width: 110, align: 'right', render: (a) => <span className="t-strong">{formatINR(a.decEarnings)}</span> },
            {
              key: 'al',
              header: 'Alert',
              render: (a) => (a.alert ? <Pill tone={a.alert === 'Below 4 h today' ? 'warning' : 'danger'}>⚠ {a.alert}</Pill> : <Pill tone="success">On track</Pill>),
            },
          ]}
        />
      </Card>
    </div>
  );
}
