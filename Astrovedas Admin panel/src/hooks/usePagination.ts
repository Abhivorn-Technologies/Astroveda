import { useEffect, useMemo, useState } from 'react';

export function usePagination<T>(rows: T[], pageSize: number, resetKey: unknown = null) {
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [resetKey]);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const pageRows = useMemo(() => rows.slice((current - 1) * pageSize, current * pageSize), [rows, current, pageSize]);
  return { page: current, setPage, pageRows, total: rows.length, pageSize };
}
