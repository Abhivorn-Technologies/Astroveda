import { useState } from 'react';
import { Avatar } from '../../components/common/Avatar';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Dropdown, Note, SearchInput, Toggle } from '../../components/common/Controls';
import { KpiCard, KpiRow } from '../../components/common/KpiCard';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable, RowActions, TwoLine } from '../../components/tables/DataTable';
import { useToast } from '../../hooks/useToast';
import { navigate } from '../../routes/router';
import { remediesApi } from '../../services/api';
import { db } from '../../services/db';
import { downloadCSV } from '../../utils/csv';
import { formatINR, includesText } from '../../utils/format';
import { useStore } from '../../utils/store';
import { RemediesTabs } from './RemediesTabs';

/** Figma: A14 Remedies (Remedy list tab) */
export default function RemediesPage() {
  const toast = useToast();
  const remedies = useStore(db.remedies);
  const suggestions = useStore(db.remedySuggestions);
  const remedyOrders = useStore(db.remedyOrders);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');

  const astrologerCount = new Set(suggestions.map((s) => s.astrologerId)).size;
  const orderedCount = suggestions.filter((s) => s.status === 'Ordered' || s.status === 'Accepted').length;
  const orderPct = suggestions.length ? Math.round((orderedCount / suggestions.length) * 100) : 0;
  const creditedCommission = remedyOrders
    .filter((o) => o.commissionStatus === 'Credited')
    .reduce((sum, o) => sum + o.commission, 0);

  const rows = remedies.filter(
    (r) =>
      (status === 'all' || (status === 'visible' ? r.visible : !r.visible)) &&
      includesText([r.name, r.sub, r.planet, r.helpsWith], query),
  );

  const exportCSV = () => {
    downloadCSV(
      'remedies.csv',
      ['ID', 'Pooja', 'For planet', 'Duration', 'Price', 'Astrologer earns', 'Ordered', 'Visible'],
      rows.map((r) => [r.id, r.name, r.planet, r.duration, r.price, r.commission, r.ordered, r.visible ? 'Yes' : 'No']),
    );
    toast.success(`${rows.length} poojas exported.`);
  };

  return (
    <div className="stack">
      <PageHeader
        title="Remedies"
        subtitle="Remedies are poojas only. Astrologers suggest them to clients from this list and earn the commission you set."
        actions={
          <>
            <Button onClick={exportCSV}>Export</Button>
            <Button variant="primary" onClick={() => navigate('/remedies/new')}>
              + Add pooja
            </Button>
          </>
        }
      />
      <RemediesTabs current="/remedies" count={remedies.length} />

      <KpiRow cols={4}>
        <KpiCard label="Remedy poojas" value={remedies.length} hint={`${remedies.filter((r) => r.visible).length} visible to astrologers`} />
        <KpiCard label="Suggested" value={suggestions.length} hint={`By ${astrologerCount} astrologers`} onClick={() => navigate('/remedies/suggested')} />
        <KpiCard label="Ordered" value={orderedCount} valueTone="success" hint={`${orderPct}% of suggestions`} onClick={() => navigate('/remedies/orders')} />
        <KpiCard label="Commission" value={formatINR(creditedCommission)} valueTone="primary" hint="Added to settlements" />
      </KpiRow>

      <div className="row-wrap">
        <SearchInput value={query} onChange={setQuery} placeholder="Search poojas by name or planet" width={280} />
        <span className="spacer" />
        <Dropdown
          ariaLabel="Status"
          prefix="Status: "
          value={status}
          onChange={setStatus}
          align="right"
          options={[
            { key: 'all', label: 'All' },
            { key: 'visible', label: 'Visible' },
            { key: 'hidden', label: 'Hidden' },
          ]}
        />
      </div>

      <Card>
        <DataTable
          rows={rows}
          rowKey={(r) => r.id}
          minWidth={980}
          onRowClick={(r) => navigate(`/remedies/${r.id}/edit`)}
          empty={{ title: 'No poojas found', body: 'Try another name or filter.', action: <Button size="sm" onClick={() => navigate('/remedies/new')}>+ Add pooja</Button> }}
          columns={[
            {
              key: 'r',
              header: 'Pooja',
              width: 270,
              render: (r) => (
                <div className="row" style={{ gap: 10, opacity: r.visible ? 1 : 0.55 }}>
                  <Avatar name="Pooja" size={36} square />
                  <TwoLine main={r.name} sub={r.sub} />
                </div>
              ),
            },
            { key: 'pl', header: 'For planet', width: 130, render: (r) => r.planet },
            { key: 'd', header: 'Duration', width: 90, render: (r) => r.duration },
            { key: 'p', header: 'Price', width: 80, align: 'right', render: (r) => <span className="t-strong">{r.price ? formatINR(r.price) : 'Free'}</span> },
            { key: 'c', header: 'Astrologer earns', width: 120, align: 'right', render: (r) => (r.commission ? <span className="c-success t-strong">{formatINR(r.commission)}</span> : '—') },
            { key: 'o', header: 'Ordered', width: 80, align: 'right', render: (r) => r.ordered },
            {
              key: 'v',
              header: 'Visible',
              width: 70,
              align: 'center',
              render: (r) => (
                <RowActions>
                  <Toggle
                    checked={r.visible}
                    label={`${r.name} visible to astrologers`}
                    onChange={async (v) => {
                      await remediesApi.setVisible(r.id, v);
                      toast.success(v ? `${r.name} can be suggested again.` : `${r.name} is hidden from “Suggest a remedy”.`);
                    }}
                  />
                </RowActions>
              ),
            },
            {
              key: 'e',
              header: 'Actions',
              srHeader: true,
              align: 'right',
              render: (r) => (
                <RowActions>
                  <Button size="sm" onClick={() => navigate(`/remedies/${r.id}/edit`)}>
                    Edit
                  </Button>
                </RowActions>
              ),
            },
          ]}
        />
      </Card>

      <Note>
        Flow: astrologer suggests a pooja in chat → user sees it in "Suggested for you" and books it → it appears in Pooja orders, where our team
        calls to fix the date, time and mode → the astrologer's commission is credited after the pooja is completed.
      </Note>
    </div>
  );
}
