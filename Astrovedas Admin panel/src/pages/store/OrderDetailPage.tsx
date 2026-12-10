import { useState } from 'react';
import { Avatar } from '../../components/common/Avatar';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { DetailList, Note, Steps } from '../../components/common/Controls';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill } from '../../components/common/Pill';
import { SelectField, TextField } from '../../components/forms/Field';
import { ConfirmDialog } from '../../components/modals/ConfirmDialog';
import { DataTable, TwoLine } from '../../components/tables/DataTable';
import { useToast } from '../../hooks/useToast';
import { useParams } from '../../routes/router';
import { storeApi } from '../../services/api';
import { db } from '../../services/db';
import type { StoreOrder } from '../../types';
import { formatINR } from '../../utils/format';
import { useStore } from '../../utils/store';
import NotFoundPage from '../NotFoundPage';

const COURIERS = ['Bluedart', 'Delhivery', 'DTDC', 'India Post', 'Ekart'];

/** Figma: A24 Order detail (back link "← Store orders"). Cancel and delivered confirmations are code-built. */
export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const orders = useStore(db.storeOrders);
  const order = orders.find((o) => o.id === id);
  const [cancelling, setCancelling] = useState(false);
  const [delivering, setDelivering] = useState(false);

  if (!order) return <NotFoundPage />;

  const subtotal = order.items.reduce((s, i) => s + i.amount * i.qty, 0);
  const done = { 'To ship': 1, Shipped: 3, Delivered: 5, Cancelled: 1 }[order.status];
  const stateLabel = order.status === 'To ship' ? 'Preparing' : order.status === 'Shipped' ? 'In transit' : order.status;

  return (
    <div className="stack">
      <PageHeader
        back={{ label: 'Store orders', to: '/store/orders' }}
        title={`Order ${order.id}`}
        subtitle={`Placed ${order.placed} · paid by ${order.payment.split(' ')[0]}`}
        actions={
          <>
            <Button onClick={() => window.print()}>Print invoice</Button>
            {order.status === 'To ship' && (
              <Button variant="dangerSoft" onClick={() => setCancelling(true)}>
                Cancel order
              </Button>
            )}
          </>
        }
      />

      <div className="split" style={{ ['--aside' as string]: '396px' }}>
        <div className="stack">
          <Card title="Items" actions={<Pill tone={order.status === 'Cancelled' ? 'muted' : order.status === 'Delivered' ? 'success' : 'warning'}>{stateLabel}</Pill>}>
            <DataTable
              rows={order.items}
              rowKey={(i) => i.name + i.variant}
              minWidth={520}
              columns={[
                {
                  key: 'i',
                  header: 'Item',
                  width: 300,
                  render: (i) => (
                    <div className="row" style={{ gap: 10 }}>
                      <Avatar name={i.name.replace(/^\d+\s/, '')} size={36} square />
                      <TwoLine main={i.name} sub={i.sub} />
                    </div>
                  ),
                },
                { key: 'v', header: 'Variant', width: 100, render: (i) => i.variant },
                { key: 'q', header: 'Qty', width: 60, align: 'right', render: (i) => i.qty },
                { key: 'a', header: 'Amount', align: 'right', render: (i) => <span className="t-strong">{formatINR(i.amount * i.qty)}</span> },
              ]}
            />
            <DetailList
              variant="plain"
              items={[
                { label: 'Subtotal', value: formatINR(subtotal) },
                ...(order.coupon ? [{ label: `Coupon ${order.coupon.code}`, value: <span className="c-success">− {formatINR(order.coupon.amount)}</span> }] : []),
                { label: 'Delivery', value: order.digital ? 'Digital' : 'Free' },
                { label: <span className="t-strong">Total paid</span>, value: <span className="t-extra">{formatINR(order.amount)}</span> },
              ]}
            />
          </Card>

          <Card title="Customer & delivery">
            <DetailList
              variant="plain"
              items={[
                { label: 'Customer', value: `${order.userName} · ${order.userId}` },
                { label: 'Mobile', value: order.mobile },
                { label: 'Address', value: order.address },
                { label: 'Payment', value: order.payment },
                ...(order.suggestedBy ? [{ label: 'Suggested by', value: `${order.suggestedBy} · commission ₹${order.commission}` }] : []),
              ]}
            />
          </Card>
        </div>

        <div className="stack">
          <Card title="Status">
            {order.status === 'Cancelled' ? (
              <Note muted>Cancelled before shipping. {formatINR(order.amount)} was refunded to the original payment method.</Note>
            ) : (
              <Steps
                vertical
                done={done}
                current={order.status === 'Delivered' ? undefined : done}
                steps={[
                  { title: 'Confirmed', hint: order.placed.replace(' 2026', '') },
                  { title: 'Preparing', hint: order.status === 'To ship' ? 'Now' : 'Done' },
                  { title: 'Shipped', hint: order.courier ? `${order.courier} · ${order.tracking}` : undefined },
                  { title: 'In transit' },
                  { title: 'Delivered' },
                ]}
              />
            )}
          </Card>

          {order.status === 'To ship' && (order.digital ? <DigitalCard order={order} /> : <ShipCard order={order} />)}
          {order.status === 'Shipped' && (
            <Card title="Tracking">
              <DetailList
                variant="plain"
                items={[
                  { label: 'Courier', value: order.courier },
                  { label: 'Tracking number', value: order.tracking },
                ]}
              />
              <Button variant="primary" block onClick={() => setDelivering(true)}>
                Mark as delivered
              </Button>
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={cancelling}
        onClose={() => setCancelling(false)}
        title={`Cancel order ${order.id}?`}
        description={`${formatINR(order.amount)} is refunded to ${order.userName}'s original payment method (${order.payment.split(' ')[0]}). ${order.suggestedBy ? `${order.suggestedBy} gets no commission. ` : ''}This cannot be undone.`}
        reasonLabel="Reason (shown to the user)"
        reasonPlaceholder="e.g. Item out of stock"
        confirmLabel="Cancel & refund"
        onConfirm={async () => {
          await storeApi.cancel(order.id);
          setCancelling(false);
          toast.success(`${order.id} cancelled. ${formatINR(order.amount)} refund started.`);
        }}
      />
      <ConfirmDialog
        open={delivering}
        onClose={() => setDelivering(false)}
        icon="✓"
        iconTone="success"
        confirmVariant="primary"
        title="Mark as delivered?"
        description={order.suggestedBy ? `${order.suggestedBy}'s ₹${order.commission} commission is credited to this month's settlement.` : 'The user is asked to rate the product.'}
        confirmLabel="Mark delivered"
        onConfirm={async () => {
          await storeApi.markDelivered(order.id);
          setDelivering(false);
          toast.success(`${order.id} marked delivered.`);
        }}
      />
    </div>
  );
}

function ShipCard({ order }: { order: StoreOrder }) {
  const toast = useToast();
  const [courier, setCourier] = useState('Bluedart');
  const [tracking, setTracking] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const ship = async () => {
    const t = tracking.trim();
    if (!/^[A-Za-z0-9 ]{8,20}$/.test(t)) {
      setError('Enter the courier tracking number (8–20 letters or digits).');
      return;
    }
    setBusy(true);
    await storeApi.ship(order.id, courier, t.toUpperCase());
    setBusy(false);
    toast.success(`${order.id} shipped with ${courier}. ${order.userName} can track it in My orders.`);
  };

  return (
    <Card title="Ship this order">
      <SelectField label="Courier" value={courier} onChange={setCourier} options={COURIERS} />
      <TextField
        label="Tracking number"
        value={tracking}
        onChange={(v) => {
          setTracking(v);
          setError(undefined);
        }}
        placeholder="7781 2245 019"
        error={error}
        hint="The user sees tracking in My orders."
      />
      <Button variant="primary" block loading={busy} onClick={ship}>
        Mark as shipped
      </Button>
    </Card>
  );
}

function DigitalCard({ order }: { order: StoreOrder }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Card title="Send digital item">
      <p className="t-secondary">This is a digital item. Sending it adds it to the user’s My orders and marks the order delivered.</p>
      <Button
        variant="primary"
        block
        loading={busy}
        onClick={async () => {
          setBusy(true);
          await storeApi.sendDigital(order.id);
          setBusy(false);
          toast.success(`${order.id} sent to ${order.userName}.`);
        }}
      >
        Send now
      </Button>
    </Card>
  );
}
