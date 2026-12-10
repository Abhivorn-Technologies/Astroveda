import type { Product, ProductStatus, ProductVariant } from '../types';

export const PRODUCT_CATEGORIES = ['Rudraksha', 'Gemstones', 'Yantras', 'Pooja items'] as const;

export function defaultVariant(p: Pick<Product, 'variants'>): ProductVariant | undefined {
  return p.variants.find((v) => /default/i.test(v.size)) ?? p.variants[0];
}

export function totalStock(p: Pick<Product, 'variants'>): number {
  return p.variants.reduce((s, v) => s + v.stock, 0);
}

export function productStatus(p: Product): ProductStatus {
  if (!p.visible) return 'Hidden';
  const stock = totalStock(p);
  if (stock === 0) return 'Out of stock';
  if (stock < 10) return 'Low stock';
  return 'Live';
}

export function discountPct(v: Pick<ProductVariant, 'mrp' | 'price'>): number {
  return v.mrp > 0 ? Math.round(((v.mrp - v.price) / v.mrp) * 100) : 0;
}
