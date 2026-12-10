import { useState } from 'react';
import { Avatar } from '../../components/common/Avatar';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { DetailList, EmptyState, Tabs } from '../../components/common/Controls';
import { KpiCard, KpiRow } from '../../components/common/KpiCard';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill } from '../../components/common/Pill';
import { ConfirmDialog } from '../../components/modals/ConfirmDialog';
import { DataTable, TwoLine } from '../../components/tables/DataTable';
import { useToast } from '../../hooks/useToast';
import { Link, navigate, useParams } from '../../routes/router';
import { usersApi } from '../../services/api';
import { db, userConsultations, userRemedies } from '../../services/db';
import type { UserConsultation } from '../../types';
import { formatDate, formatINR } from '../../utils/format';
import { useStore } from '../../utils/store';
import NotFoundPage from '../NotFoundPage';

type Tab = 'consultations' | 'wallet' | 'orders' | 'remedies' | 'reviews';

const SUGGESTION_TONE = { New: 'info', Ordered: 'success', Accepted: 'success', Declined: 'muted', Expired: 'muted' } as const;

/** Figma: A04 User detail */
export default function UserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const users = useStore(db.users);
  const history = useStore(db.sessionHistory);
  const transactions = useStore(db.transactions);
  const storeOrders = useStore(db.storeOrders);
  const poojaOrders = useStore(db.poojaOrders);
  const suggestions = useStore(db.remedySuggestions);
  const premium = useStore(db.premium);
  const [tab, setTab] = useState<Tab>('consultations');
  const [confirmBlock, setConfirmBlock] = useState(false);

  const user = users.find((u) => u.id === id);
  if (!user) return <NotFoundPage />;

  const blocked = user.status === 'Blocked';
  const firstName = user.name.split(' ')[0];

  const consultations: UserConsultation[] =
    user.id === 'U-20418'
      ? userConsultations
      : history
          .filter((h) => h.userId === user.id)
          .map((h) => ({
            date: formatDate(h.date, { year: false }),
            astrologer: h.astrologerName,
            sub: h.type,
            mode: h.mode,
            topic: '—',
            minutes: h.minutes,
            amount: h.amount ? formatINR(h.amount) : 'Free',
          }));

  const wallet = transactions.filter((t) => t.userId === user.id);
  const orders = [
    ...storeOrders.filter((o) => o.userId === user.id).map((o) => ({ id: o.id, what: o.item, kind: 'Store', amount: o.amount, status: o.status, to: `/store/orders/${o.id}` })),
    ...poojaOrders.filter((o) => o.mobile === user.mobile).map((o) => ({ id: o.id, what: o.pooja, kind: 'Pooja', amount: o.paid, status: o.statusLabel, to: `/pooja-orders/${o.id}` })),
  ];
  const remedies =
    userRemedies[user.id] ??
    suggestions
      .filter((s) => s.clientId === user.id)
      .map((s) => ({ remedy: s.remedy, sub: 'Pooja', by: s.astrologerName, price: s.price, status: s.status, commission: s.commission }));
  const sub = premium.find((p) => p.userId === user.id && p.status === 'Active');

  const totalSpent = consultations.reduce((sum, c) => sum + (Number(c.amount.replace(/[^\d]/g, '')) || 0), 0);
  const chat = consultations.filter((c) => c.mode === 'Chat').length;

  return (
    <div className="stack">
      <PageHeader
        back={{ label: 'Users', to: '/users' }}
        title={user.name}
        subtitle={`User ID ${user.id} · joined ${formatDate(user.joined)}`}
        actions={
          blocked ? (
            <Button variant="successSoft" onClick={() => setConfirmBlock(true)}>
              Unblock user
            </Button>
          ) : (
            <Button variant="dangerSoft" onClick={() => setConfirmBlock(true)}>
              Block user
            </Button>
          )
        }
      />

      <div className="split-reverse">
        <div className="stack">
          <Card>
            <div className="row" style={{ gap: 12 }}>
              <Avatar name={user.name} size={48} />
              <TwoLine main={<span className="t-extra">{user.name}</span>} sub={`User since ${formatDate(user.joined)} · Verified`} />
            </div>
            <DetailList
              items={[
                { label: 'Full name', value: user.name },
                { label: 'Mobile', value: user.mobile },
                { label: 'App language', value: user.language },
                { label: 'Gender', value: user.gender },
                { label: 'Date of birth', value: formatDate(user.dob) },
                { label: 'Time of birth', value: user.tob },
                { label: 'Place of birth', value: `${user.city}, ${user.state}` },
                { label: 'Signed up', value: `${formatDate(user.joined)} · ${user.signupMethod}` },
                { label: 'Free 2-min chat', value: user.freeChatUsed },
                {
                  label: 'Status',
                  value: <Pill tone={blocked ? 'danger' : user.status === 'New' ? 'info' : 'success'}>{user.status}</Pill>,
                },
              ]}
            />
          </Card>
          <Card title="Premium & referral">
            {sub ? (
              <DetailList
                variant="plain"
                items={[
                  { label: 'Plan', value: `${sub.plan} · ₹${sub.amount}` },
                  { label: 'Started', value: `${sub.date} 2026` },
                  { label: 'Renews', value: `${sub.date} 2027` },
                  { label: 'Premium discount', value: '10% on every consultation' },
                  {
                    label: 'Referred by',
                    value: sub.referrer ? `${sub.referrer} · ${sub.referralId}` : '—',
                  },
                  { label: 'Commission', value: sub.commission ? `₹${sub.commission} (25%) · Dec settlement` : '—' },
                ]}
              />
            ) : (
              <EmptyState title="Free plan" body={`${firstName} has not bought Premium yet.`} />
            )}
          </Card>
        </div>

        <div className="stack" style={{ minWidth: 0 }}>
          <KpiRow cols={4}>
            <KpiCard label="Wallet balance" value={formatINR(user.wallet)} valueTone="primary" hint={wallet[0] ? `Last recharge ${wallet.find((w) => w.type === 'Recharges')?.amount.replace('+ ', '') ?? '—'} today` : 'Last recharge ₹500 on 06 Nov'} />
            <KpiCard label="Consultations" value={user.sessions} hint={`Chat ${chat} · Call ${consultations.length - chat}`} />
            <KpiCard label="Total spent" value={user.id === 'U-20418' ? '₹4,820' : formatINR(totalSpent)} hint="Since joining" />
            <KpiCard label="Orders & pooja" value={orders.length} hint={`${orders.filter((o) => o.status === 'Delivered' || o.status === 'Completed').length} delivered this month`} />
          </KpiRow>

          <Card
            title={
              <Tabs<Tab>
                ariaLabel="User records"
                value={tab}
                onChange={setTab}
                items={[
                  { key: 'consultations', label: 'Consultations' },
                  { key: 'wallet', label: 'Wallet' },
                  { key: 'orders', label: 'Orders & pooja' },
                  { key: 'remedies', label: 'Remedies suggested' },
                  { key: 'reviews', label: 'Reviews' },
                ]}
              />
            }
          >
            {tab === 'consultations' && (
              <DataTable
                rows={consultations}
                rowKey={(c) => `${c.date}${c.astrologer}`}
                minWidth={620}
                empty={{ title: 'No consultations yet' }}
                columns={[
                  { key: 'd', header: 'Date', width: 110, render: (c) => c.date },
                  { key: 'a', header: 'Astrologer', width: 170, render: (c) => <TwoLine main={c.astrologer} sub={c.sub} /> },
                  { key: 't', header: 'Type', width: 80, render: (c) => <Pill tone={c.mode === 'Call' ? 'info' : 'neutral'}>{c.mode}</Pill> },
                  { key: 'tp', header: 'Topic', width: 100, render: (c) => c.topic },
                  { key: 'm', header: 'Minutes', width: 80, align: 'right', render: (c) => c.minutes },
                  { key: 'amt', header: 'Amount', align: 'right', render: (c) => <span className="t-strong">{c.amount}</span> },
                ]}
              />
            )}
            {tab === 'wallet' && (
              <DataTable
                rows={wallet}
                rowKey={(t) => t.id}
                minWidth={620}
                empty={{ title: 'No wallet activity', body: 'Recharges and spends appear here.' }}
                columns={[
                  { key: 'id', header: 'Txn ID', width: 140, render: (t) => <span className="t-small-muted">{t.id}</span> },
                  { key: 'd', header: 'Description', width: 190, render: (t) => <TwoLine main={t.description} sub={t.method} /> },
                  { key: 'time', header: 'Time', width: 90, render: (t) => t.time },
                  { key: 'a', header: 'Amount', width: 90, align: 'right', render: (t) => <span className={t.amount.startsWith('+') ? 'c-success t-strong' : 't-strong'}>{t.amount}</span> },
                  { key: 'w', header: 'Wallet after', align: 'right', render: (t) => t.walletAfter },
                ]}
              />
            )}
            {tab === 'orders' && (
              <DataTable
                rows={orders}
                rowKey={(o) => o.id}
                minWidth={620}
                onRowClick={(o) => navigate(o.to)}
                empty={{ title: 'No orders yet', body: 'Store and pooja orders appear here.' }}
                columns={[
                  { key: 'id', header: 'Order', width: 130, render: (o) => <span className="t-strong">{o.id}</span> },
                  { key: 'w', header: 'Item', width: 220, render: (o) => <TwoLine main={o.what} sub={o.kind} /> },
                  { key: 'a', header: 'Amount', width: 90, align: 'right', render: (o) => formatINR(o.amount) },
                  { key: 's', header: 'Status', render: (o) => <Pill tone="muted">{o.status}</Pill> },
                ]}
              />
            )}
            {tab === 'remedies' && <RemediesTable rows={remedies} />}
            {tab === 'reviews' && <EmptyState title="No reviews yet" body={`${firstName} has not reviewed any astrologer.`} />}
          </Card>

          <Card
            title={`Remedies suggested to ${firstName}`}
            actions={
              <Link to="/remedies/suggested" className="t-link">
                All remedies ›
              </Link>
            }
          >
            <RemediesTable rows={remedies} />
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmBlock}
        onClose={() => setConfirmBlock(false)}
        title={blocked ? `Unblock ${user.name}?` : `Block ${user.name}?`}
        description={
          blocked
            ? `${firstName} can sign in, recharge and start consultations again.`
            : `${firstName} is signed out at once and cannot start chats, calls or orders. Wallet balance (${formatINR(user.wallet)}) is kept.`
        }
        confirmLabel={blocked ? 'Unblock user' : 'Block user'}
        confirmVariant={blocked ? 'primary' : 'danger'}
        iconTone={blocked ? 'success' : 'danger'}
        reasonLabel={blocked ? undefined : 'Reason (kept in the audit log)'}
        reasonPlaceholder="e.g. Abusive messages reported by 3 astrologers"
        onConfirm={async () => {
          await usersApi.setBlocked(user.id, !blocked);
          toast.success(blocked ? `${user.name} is unblocked.` : `${user.name} is blocked.`);
          setConfirmBlock(false);
        }}
      />
    </div>
  );
}

function RemediesTable({
  rows,
}: {
  rows: Array<{ remedy: string; sub: string; by: string; price: string; status: keyof typeof SUGGESTION_TONE; commission: string }>;
}) {
  return (
    <DataTable
      rows={rows}
      rowKey={(r) => r.remedy}
      minWidth={620}
      empty={{ title: 'No remedies suggested yet' }}
      columns={[
        { key: 'r', header: 'Remedy', width: 230, render: (r) => <TwoLine main={r.remedy} sub={r.sub} /> },
        { key: 'b', header: 'Suggested by', width: 150, render: (r) => r.by },
        { key: 'p', header: 'Price', width: 90, align: 'right', render: (r) => r.price },
        { key: 's', header: 'Status', width: 100, render: (r) => <Pill tone={SUGGESTION_TONE[r.status]}>{r.status}</Pill> },
        { key: 'c', header: 'Commission', align: 'right', render: (r) => r.commission },
      ]}
    />
  );
}
