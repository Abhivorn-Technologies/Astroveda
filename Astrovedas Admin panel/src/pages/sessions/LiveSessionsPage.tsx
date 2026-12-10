import { useMemo, useState } from 'react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Dropdown, Note, Tabs } from '../../components/common/Controls';
import { KpiCard, KpiRow } from '../../components/common/KpiCard';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill } from '../../components/common/Pill';
import { ConfirmDialog } from '../../components/modals/ConfirmDialog';
import { DataTable, RowActions, TwoLine, Who } from '../../components/tables/DataTable';
import { useToast } from '../../hooks/useToast';
import { navigate } from '../../routes/router';
import { sessionsApi } from '../../services/api';
import { db } from '../../services/db';
import type { LiveSession } from '../../types';
import { downloadCSV } from '../../utils/csv';
import { rateLabel, walletLabel } from '../../utils/sessions';
import { useStore } from '../../utils/store';

type ModeFilter = 'all' | 'Chat' | 'Call';

/** Figma: A02 Live sessions */
export default function LiveSessionsPage() {
  const toast = useToast();
  const sessions = useStore(db.liveSessions);
  const [mode, setMode] = useState<ModeFilter>('all');
  const [category, setCategory] = useState('all');
  const [ending, setEnding] = useState<LiveSession | null>(null);

  const chat = sessions.filter((s) => s.mode === 'Chat').length;
  const call = sessions.length - chat;

  const categories = useMemo(() => Array.from(new Set(sessions.map((s) => s.category))), [sessions]);

  const rows = sessions.filter(
    (s) =>
      (mode === 'all' || s.mode === mode) &&
      (category === 'all' || s.category === category),
  );

  const exportToday = () => {
    downloadCSV(
      'live-sessions-today.csv',
      ['Session', 'Astrologer', 'Astrologer ID', 'Client', 'Type', 'Topic', 'Running', 'Wallet left', 'Rate'],
      sessions.map((s) => [s.id, s.astrologerName, s.astrologerId, s.clientName, s.mode, s.topic, s.running, walletLabel(s), rateLabel(s)]),
    );
    toast.success('Export downloaded.');
  };

  return (
    <div className="stack">
      <PageHeader
        title="Live sessions"
        subtitle="Every chat and call running right now, refreshed every 5 seconds."
        actions={
          <>
            {/* Code addition: entry point to A28 Session history, which Figma does not link. */}
            <Button onClick={() => navigate('/live-sessions/history')}>Session history</Button>
            <Button onClick={exportToday}>Export today</Button>
          </>
        }
      />

      <KpiRow cols={4}>
        <KpiCard label="Live now" value={sessions.length} hint={`Chat ${chat} · Call ${call}`} />
        <KpiCard label="Waiting in queues" value="12" hint="Across 9 astrologers" />
        <KpiCard label="Average wait" value="4 min" hint="Longest 11 min" />
        <KpiCard label="Missed today" value="23" valueTone="danger" hint="Astrologer did not answer" />
      </KpiRow>

      <div className="row-wrap">
        <Tabs<ModeFilter>
          ariaLabel="Session type"
          value={mode}
          onChange={setMode}
          items={[
            { key: 'all', label: `All · ${sessions.length}` },
            { key: 'Chat', label: `Chat · ${chat}` },
            { key: 'Call', label: `Call · ${call}` },
          ]}
        />
        <Dropdown
          ariaLabel="Category"
          value={category}
          onChange={setCategory}
          options={[{ key: 'all', label: 'All categories' }, ...categories.map((c) => ({ key: c, label: c }))]}
        />
      </div>

      <Card>
        <DataTable
          rows={rows}
          rowKey={(r) => r.id}
          minWidth={980}
          empty={{ title: 'No live sessions match', body: 'Change the filters or wait for new sessions to start.' }}
          columns={[
            { key: 'id', header: 'Session', width: 100, render: (r) => <span className="t-strong">{r.id}</span> },
            { key: 'a', header: 'Astrologer', width: 200, render: (r) => <Who name={r.astrologerName} sub={`ID ${r.astrologerId}`} /> },
            { key: 'c', header: 'Client', width: 130, render: (r) => <TwoLine main={r.clientName} sub={r.clientMobile} /> },
            { key: 't', header: 'Type', width: 80, render: (r) => <Pill tone={r.mode === 'Call' ? 'info' : 'neutral'}>{r.mode}</Pill> },
            { key: 'topic', header: 'Topic', width: 130, render: (r) => r.topic },
            { key: 'run', header: 'Running', width: 90, render: (r) => <span className="t-strong">{r.running}</span> },
            {
              key: 'w',
              header: 'Wallet left',
              width: 100,
              render: (r) => <span className={!r.billing && r.walletLeft < 250 ? 'c-danger t-strong' : undefined}>{walletLabel(r)}</span>,
            },
            { key: 'rate', header: 'Rate', width: 80, render: (r) => rateLabel(r) },
            {
              key: 'act',
              header: 'Actions',
              srHeader: true,
              align: 'right',
              render: (r) => (
                <RowActions>
                  <Button size="sm" variant="dangerSoft" onClick={() => setEnding(r)}>
                    End
                  </Button>
                </RowActions>
              ),
            },
          ]}
        />
      </Card>

      <Note>
        Sessions bill per minute from the client wallet. Category sessions are prepaid (₹200 / 6 min) and the free 2-minute chat is
        once per user. Ending a session from here stops billing at once and notifies both sides.
      </Note>

      <ConfirmDialog
        open={!!ending}
        onClose={() => setEnding(null)}
        title={`End session ${ending?.id ?? ''}?`}
        description={
          ending
            ? `${ending.astrologerName} and ${ending.clientName} will be disconnected now. Billing stops at ${ending.running} and both sides are notified.`
            : undefined
        }
        confirmLabel="End session"
        onConfirm={async () => {
          if (!ending) return;
          await sessionsApi.end(ending.id);
          toast.success(`Session ${ending.id} ended. Both sides were notified.`);
          setEnding(null);
        }}
      />
    </div>
  );
}
