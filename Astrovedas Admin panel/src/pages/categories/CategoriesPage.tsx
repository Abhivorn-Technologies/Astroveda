import { useState } from 'react';
import { Avatar } from '../../components/common/Avatar';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { DetailList, Dropdown, SettingRow, Toggle } from '../../components/common/Controls';
import { KpiCard, KpiRow } from '../../components/common/KpiCard';
import { PageHeader } from '../../components/common/PageHeader';
import { TextField } from '../../components/forms/Field';
import { DataTable, RowActions, TwoLine } from '../../components/tables/DataTable';
import { useToast } from '../../hooks/useToast';
import { navigate } from '../../routes/router';
import { categoriesApi } from '../../services/api';
import { db } from '../../services/db';
import type { Category } from '../../types';
import { delay, useStore } from '../../utils/store';

type Sort = 'booked' | 'name' | 'price' | 'order';

const SORTS: Record<Sort, { label: string; fn: (a: Category, b: Category) => number }> = {
  booked: { label: 'Most booked', fn: (a, b) => b.booked - a.booked },
  name: { label: 'Name A–Z', fn: (a, b) => a.name.localeCompare(b.name) },
  price: { label: 'Price, high to low', fn: (a, b) => b.price - a.price },
  order: { label: 'Order on Home', fn: () => 0 },
};

/** Figma: A13 Categories & pricing */
export default function CategoriesPage() {
  const toast = useToast();
  const categories = useStore(db.categories);
  const plans = useStore(db.premiumPlans);
  const freeChat = useStore(db.freeChat);
  const [sort, setSort] = useState<Sort>('booked');
  const [minutes, setMinutes] = useState(String(freeChat.minutes));
  const [times, setTimes] = useState(String(freeChat.timesPerUser));
  const [freeError, setFreeError] = useState<string>();
  const [savingFree, setSavingFree] = useState(false);

  const rows = [...categories].sort(SORTS[sort].fn);
  const visible = categories.filter((c) => c.visible).length;
  const freeDirty = minutes !== String(freeChat.minutes) || times !== String(freeChat.timesPerUser);

  const saveFree = async () => {
    const m = Number(minutes);
    const t = Number(times);
    if (!(m >= 1 && m <= 10) || !(t >= 1 && t <= 3)) {
      setFreeError('Free minutes: 1–10. Times per user: 1–3.');
      return;
    }
    setSavingFree(true);
    await delay(null);
    db.freeChat.set((f) => ({ ...f, minutes: m, timesPerUser: t }));
    setSavingFree(false);
    toast.success(`Free first chat is now ${m} min, ${t === 1 ? 'once' : `${t} times`} per user.`);
  };

  return (
    <div className="stack">
      <PageHeader
        title="Categories & pricing"
        subtitle="Fixed-price category consultations, the free first chat, and per-minute general prediction."
        actions={
          <Button variant="primary" onClick={() => navigate('/categories/new')}>
            + Add category
          </Button>
        }
      />

      <KpiRow cols={4}>
        <KpiCard label="Categories" value={categories.length} hint={`${visible} active · ${categories.length - visible} hidden`} />
        <KpiCard label="Category sessions" value="1,284" hint="This month" />
        <KpiCard label="Free chats used" value="3,410" hint={`${freeChat.minutes} min, ${freeChat.timesPerUser === 1 ? 'once' : `${freeChat.timesPerUser} times`} per user`} />
        <KpiCard label="Premium discount" value={`${plans.discount}%`} valueTone="primary" hint="Applied at checkout" onClick={() => navigate('/premium')} />
      </KpiRow>

      <Card
        title="Consultation categories"
        subtitle="Users pay once at checkout; astrologers earn their per-minute rate for the time used."
        stackedTitle
        actions={
          <Dropdown<Sort>
            ariaLabel="Sort categories"
            prefix="Sort: "
            value={sort}
            onChange={setSort}
            align="right"
            options={(Object.keys(SORTS) as Sort[]).map((k) => ({ key: k, label: SORTS[k].label }))}
          />
        }
      >
        <DataTable
          rows={rows}
          rowKey={(c) => c.id}
          minWidth={980}
          onRowClick={(c) => navigate(`/categories/${c.id}/edit`)}
          columns={[
            {
              key: 'c',
              header: 'Category',
              width: 250,
              render: (c) => (
                <div className="row" style={{ gap: 10, opacity: c.visible ? 1 : 0.55 }}>
                  <Avatar name={c.name} size={32} square />
                  <TwoLine main={c.name} sub={c.shortLine} />
                </div>
              ),
            },
            { key: 'm', header: 'Mode', width: 100, render: (c) => c.modes.map((m) => (m === 'Call' ? 'Audio' : m)).join(' · ') },
            { key: 'd', header: 'Duration', width: 84, render: (c) => `${c.duration} min` },
            { key: 'p', header: 'Price', width: 70, align: 'right', render: (c) => <span className="t-strong">₹{c.price}</span> },
            { key: 'pp', header: 'Premium price', width: 110, align: 'right', render: (c) => <span className="c-primary t-strong">{c.premiumPrice != null ? `₹${c.premiumPrice}` : '—'}</span> },
            { key: 'a', header: 'Astrologers', width: 96, align: 'right', render: (c) => c.astrologers },
            { key: 'b', header: 'Booked (Nov)', width: 104, align: 'right', render: (c) => c.booked },
            {
              key: 's',
              header: 'Show',
              width: 70,
              align: 'center',
              render: (c) => (
                <RowActions>
                  <Toggle
                    checked={c.visible}
                    label={`Show ${c.name} in app`}
                    onChange={async (v) => {
                      await categoriesApi.setVisible(c.id, v);
                      toast.success(`${c.name} is ${v ? 'shown' : 'hidden'} in the User app.`);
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
              render: (c) => (
                <RowActions>
                  <Button size="sm" onClick={() => navigate(`/categories/${c.id}/edit`)}>
                    Edit
                  </Button>
                </RowActions>
              ),
            },
          ]}
        />
      </Card>

      <div className="split-even">
        <Card title="Free first chat">
          <div className="form-grid">
            <TextField label="Free minutes" value={minutes} onChange={(v) => { setMinutes(v.replace(/\D/g, '')); setFreeError(undefined); }} inputMode="numeric" suffix="min" />
            <TextField label="Times per user" value={times} onChange={(v) => { setTimes(v.replace(/\D/g, '')); setFreeError(undefined); }} inputMode="numeric" error={freeError} />
          </div>
          <DetailList
            variant="plain"
            items={[
              { label: 'Who can use it', value: 'New users after onboarding' },
              { label: 'Astrologer is paid', value: 'Yes, at their rate' },
            ]}
          />
          <SettingRow
            title="Show on Home banner"
            checked={freeChat.showOnHome}
            onChange={(v) => {
              db.freeChat.set((f) => ({ ...f, showOnHome: v }));
              toast.success(v ? 'Free chat banner is on.' : 'Free chat banner is off.');
            }}
          />
          {freeDirty && (
            <div className="row" style={{ gap: 8 }}>
              <Button size="md" variant="primary" loading={savingFree} onClick={saveFree}>
                Save
              </Button>
              <Button
                size="md"
                onClick={() => {
                  setMinutes(String(freeChat.minutes));
                  setTimes(String(freeChat.timesPerUser));
                  setFreeError(undefined);
                }}
              >
                Cancel
              </Button>
            </div>
          )}
        </Card>

        <Card title="General prediction (per minute)">
          <DetailList
            variant="plain"
            items={[
              { label: 'Charged', value: 'Per minute from wallet' },
              { label: 'Rate', value: 'Each astrologer’s rate, set by admin' },
              { label: 'Chat and call', value: 'Same rate' },
              { label: 'Low balance warning', value: 'At 2 minutes left' },
              { label: 'Minimum to start', value: '₹50 in wallet' },
            ]}
          />
          <div>
            <Button size="md" onClick={() => navigate('/astrologers')}>
              Edit astrologer rates
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
