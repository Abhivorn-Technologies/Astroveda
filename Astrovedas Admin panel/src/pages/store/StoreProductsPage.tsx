import { useState } from 'react';
import { Avatar } from '../../components/common/Avatar';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Dropdown, SearchInput, Tabs } from '../../components/common/Controls';
import { KpiCard, KpiRow } from '../../components/common/KpiCard';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill } from '../../components/common/Pill';
import { DataTable, RowActions, TwoLine } from '../../components/tables/DataTable';
import { useToast } from '../../hooks/useToast';
import { navigate } from '../../routes/router';
import { storeApi } from '../../services/api';
import { db } from '../../services/db';
import type { ProductStatus } from '../../types';
import { formatINR, includesText } from '../../utils/format';
import { defaultVariant, discountPct, productStatus, totalStock } from '../../utils/products';
import { useStore } from '../../utils/store';

const STATUS_TONE: Record<ProductStatus, 'success' | 'danger' | 'warning' | 'muted'> = {
  Live: 'success',
  'Out of stock': 'danger',
  'Low stock': 'warning',
  Hidden: 'muted',
};

/** Figma: A22 Store products */
export default function StoreProductsPage() {
  const toast = useToast();
  const products = useStore(db.products);
  const orders = useStore(db.storeOrders);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [stock, setStock] = useState('all');
  const [status, setStatus] = useState('all');

  const categories = Array.from(
    new Set(products.map((p) => p.category).filter((c) => Boolean(c && c !== 'General'))),
  );
  const activeCategory = category === 'all' || categories.includes(category) ? category : 'all';
  const count = (c: string) => products.filter((p) => c === 'all' || p.category === c).length;
  const rows = products.filter((p) => {
    const st = productStatus(p);
    const s = totalStock(p);
    return (
      (activeCategory === 'all' || p.category === activeCategory) &&
      (stock === 'all' || (stock === 'in' ? s >= 10 : stock === 'low' ? s > 0 && s < 10 : s === 0)) &&
      (status === 'all' || st === status) &&
      includesText([p.name, p.id, p.sub], query)
    );
  });
  const hidden = products.filter((p) => !p.visible).length;
  const out = products.filter((p) => totalStock(p) === 0).length;
  const activeOrders = orders.filter((o) => o.status !== 'Cancelled');
  const soldUnits = activeOrders.reduce(
    (sum, o) => sum + o.items.reduce((itemSum, it) => itemSum + it.qty, 0),
    0,
  );
  const soldRevenue = activeOrders.reduce((sum, o) => sum + o.amount, 0);

  return (
    <div className="stack">
      <PageHeader
        back={{ label: 'Store orders', to: '/store/orders' }}
        title="Store products"
        subtitle="Products users can buy in the Store. Remedies suggested by astrologers are managed under Remedies."
        actions={
          <>
            <Button onClick={() => navigate('/store/orders')}>Orders</Button>
            <Button variant="primary" onClick={() => navigate('/store/products/new')}>
              + Add product
            </Button>
          </>
        }
      />

      <KpiRow cols={4}>
        <KpiCard label="Products" value={products.length} hint={`${products.length - hidden} live · ${hidden} hidden`} />
        <KpiCard label="Out of stock" value={out} valueTone="danger" hint="Restock soon" onClick={() => setStock('out')} />
        <KpiCard label="Bestsellers" value={products.filter((p) => p.bestseller).length} hint="Shown first in Store" />
        <KpiCard label="Sold" value={soldUnits.toLocaleString('en-IN')} valueTone="primary" hint={formatINR(soldRevenue)} />
      </KpiRow>

      <div className="row-wrap">
        <SearchInput value={query} onChange={setQuery} placeholder="Search products by name or SKU" width={280} />
        <Tabs
          ariaLabel="Product category"
          value={activeCategory}
          onChange={setCategory}
          items={[{ key: 'all', label: `All · ${count('all')}` }, ...categories.map((c) => ({ key: c, label: `${c} · ${count(c)}` }))]}
        />
        <span className="spacer" />
        <Dropdown
          ariaLabel="Stock"
          prefix="Stock: "
          value={stock}
          onChange={setStock}
          options={[
            { key: 'all', label: 'All' },
            { key: 'in', label: 'In stock' },
            { key: 'low', label: 'Low stock' },
            { key: 'out', label: 'Out of stock' },
          ]}
        />
        <Dropdown
          ariaLabel="Status"
          prefix="Status: "
          value={status}
          onChange={setStatus}
          align="right"
          options={[{ key: 'all', label: 'All' }, ...(Object.keys(STATUS_TONE) as ProductStatus[]).map((s) => ({ key: s, label: s }))]}
        />
      </div>

      <Card>
        <DataTable
          rows={rows}
          rowKey={(p) => p.id}
          minWidth={1000}
          onRowClick={(p) => navigate(`/store/products/${p.id}/edit`)}
          empty={{ title: 'No products found', body: 'Try another name, category or filter.' }}
          columns={[
            {
              key: 'p',
              header: 'Product',
              width: 260,
              render: (p) => (
                <div className="row" style={{ gap: 10, opacity: p.visible ? 1 : 0.55 }}>
                  {p.images?.[0] ? (
                    <img
                      src={p.images[0]}
                      alt={p.name}
                      style={{ width: 36, height: 36, borderRadius: 8, objectFit: 'cover', flexShrink: 0 }}
                    />
                  ) : (
                    <Avatar name={p.name} size={36} square />
                  )}
                  <TwoLine main={p.name} sub={p.sub} />
                </div>
              ),
            },
            { key: 'c', header: 'Category', width: 110, render: (p) => p.category },
            { key: 'm', header: 'MRP', width: 80, align: 'right', render: (p) => <s className="t-muted">{formatINR(defaultVariant(p)?.mrp ?? 0)}</s> },
            { key: 'pr', header: 'Price', width: 80, align: 'right', render: (p) => <span className="t-strong">{formatINR(defaultVariant(p)?.price ?? 0)}</span> },
            { key: 'o', header: 'Off', width: 60, align: 'right', render: (p) => <span className="c-success">{discountPct(defaultVariant(p) ?? { mrp: 0, price: 0 })}%</span> },
            { key: 's', header: 'Stock', width: 70, align: 'right', render: (p) => (p.visible ? totalStock(p) : '—') },
            { key: 'b', header: 'Bestseller', width: 90, render: (p) => (p.bestseller ? <Pill tone="brand">★ Bestseller</Pill> : '') },
            { key: 'st', header: 'Status', width: 110, render: (p) => <Pill tone={STATUS_TONE[productStatus(p)]}>{productStatus(p)}</Pill> },
            {
              key: 'a',
              header: 'Actions',
              srHeader: true,
              align: 'right',
              render: (p) => (
                <RowActions>
                  <Button size="sm" onClick={() => navigate(`/store/products/${p.id}/edit`)}>
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant={p.visible ? 'dangerSoft' : 'successSoft'}
                    onClick={async () => {
                      await storeApi.setProductVisible(p.id, !p.visible);
                      toast.success(p.visible ? `${p.name} is hidden from the Store.` : `${p.name} is back in the Store.`);
                    }}
                  >
                    {p.visible ? 'Hide' : 'Show'}
                  </Button>
                </RowActions>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
