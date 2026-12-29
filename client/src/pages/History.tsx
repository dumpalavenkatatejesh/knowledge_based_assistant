import { useEffect, useState } from 'react';
import { Exchange } from '../components/Exchange';
import { Empty, ErrorBox, Pager, Spinner } from '../components/ui';
import { api, query } from '../lib/api';
import { useApi, useDebounced } from '../lib/hooks';
import type { Conversation, Doc, Page } from '../lib/types';

/** Turns a yyyy-mm-dd input value into the start or end of that day in local time. */
const dayBoundary = (day: string, time: string) => (day ? new Date(`${day}T${time}`).toISOString() : '');

export function History() {
  const [search, setSearch] = useState('');
  const [documentId, setDocumentId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [actionError, setActionError] = useState('');

  const term = useDebounced(search);
  const documents = useApi<Page<Doc>>('/documents?limit=50&sort=name');
  const { data, error, loading, reload } = useApi<Page<Conversation>>(
    `/history${query({
      search: term,
      documentId,
      from: dayBoundary(from, '00:00:00'),
      to: dayBoundary(to, '23:59:59.999'),
      page,
    })}`,
  );

  useEffect(() => {
    if (data && data.pages > 0 && page > data.pages) setPage(data.pages);
  }, [data, page]);

  async function remove(id: string) {
    if (!confirm('Delete this conversation?')) return;
    setActionError('');
    try {
      await api(`/history/${id}`, { method: 'DELETE' });
      reload();
    } catch (err) {
      setActionError((err as Error).message);
    }
  }

  const filtered = Boolean(term || documentId || from || to);

  return (
    <>
      <h1 className="text-xl font-semibold">History</h1>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <input
          className="field"
          type="search"
          aria-label="Search conversations"
          placeholder="Search questions and answers"
          value={search}
          onChange={(e) => (setSearch(e.target.value), setPage(1))}
        />
        <select className="field" aria-label="Filter by document" value={documentId} onChange={(e) => (setDocumentId(e.target.value), setPage(1))}>
          <option value="">All documents</option>
          {documents.data?.items.map((d) => (
            <option key={d._id} value={d._id}>
              {d.name}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm">
          From
          <input className="field" type="date" value={from} onChange={(e) => (setFrom(e.target.value), setPage(1))} />
        </label>
        <label className="flex items-center gap-2 text-sm">
          To
          <input className="field" type="date" value={to} onChange={(e) => (setTo(e.target.value), setPage(1))} />
        </label>
      </div>

      {actionError && <ErrorBox message={actionError} />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading && <Spinner />}
      {!loading && !error && data?.items.length === 0 && (
        <Empty title={filtered ? 'No conversations match these filters' : 'No conversations yet'} />
      )}
      {!loading && !error && data?.items.map((item) => <Exchange key={item._id} item={item} showDocument onDelete={() => remove(item._id)} />)}
      {data && <Pager page={page} pages={data.pages} onChange={setPage} />}
    </>
  );
}
