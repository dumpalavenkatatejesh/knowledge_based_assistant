import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import Markdown from 'react-markdown';
import { Link } from 'react-router-dom';
import { Empty, ErrorBox, Pager, Spinner } from '../components/ui';
import { api, query } from '../lib/api';
import { formatBytes, formatDate } from '../lib/format';
import { useApi, useDebounced } from '../lib/hooks';
import type { Doc, Page } from '../lib/types';

const MAX_BYTES = 5 * 1024 * 1024;

export function Documents() {
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [uploading, setUploading] = useState(false);
  const [actionError, setActionError] = useState('');
  const [preview, setPreview] = useState<Doc | null>(null);

  const term = useDebounced(search);
  const { data, error, loading, reload } = useApi<Page<Doc>>(`/documents${query({ search: term, type, sort, page })}`);

  // Deleting the last item on a page would otherwise leave an empty page.
  useEffect(() => {
    if (data && data.pages > 0 && page > data.pages) setPage(data.pages);
  }, [data, page]);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ''; // lets the same file be chosen again
    if (!file) return;
    setActionError('');
    // Quick feedback only; the server enforces the real limit.
    if (file.size > MAX_BYTES) return setActionError('File is larger than the 5 MB limit');

    const body = new FormData();
    body.append('file', file);
    setUploading(true);
    try {
      await api('/documents', { method: 'POST', body });
      setPage(1);
      reload();
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setUploading(false);
    }
  }

  async function remove(doc: Doc) {
    if (!confirm(`Delete "${doc.name}"? Past answers stay in your history.`)) return;
    setActionError('');
    try {
      await api(`/documents/${doc._id}`, { method: 'DELETE' });
      reload();
    } catch (err) {
      setActionError((err as Error).message);
    }
  }

  const filtered = Boolean(term || type);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Documents</h1>
        <label className={`btn ${uploading ? 'pointer-events-none opacity-50' : ''}`}>
          {uploading ? 'Uploading…' : 'Upload file'}
          <input type="file" className="sr-only" accept=".pdf,.txt,.md,.markdown" onChange={upload} disabled={uploading} />
        </label>
      </div>
      <p className="text-sm text-slate-500">PDF, TXT or Markdown, up to 5 MB.</p>
      {actionError && <ErrorBox message={actionError} />}

      <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <input
          className="field"
          type="search"
          aria-label="Search documents by name"
          placeholder="Search by name"
          value={search}
          onChange={(e) => (setSearch(e.target.value), setPage(1))}
        />
        <select className="field" aria-label="Filter by type" value={type} onChange={(e) => (setType(e.target.value), setPage(1))}>
          <option value="">All types</option>
          <option value="pdf">PDF</option>
          <option value="txt">TXT</option>
          <option value="md">Markdown</option>
        </select>
        <select className="field" aria-label="Sort" value={sort} onChange={(e) => (setSort(e.target.value), setPage(1))}>
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="name">Name</option>
        </select>
      </div>

      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading && <Spinner />}
      {!loading && !error && data?.items.length === 0 && (
        <Empty title={filtered ? 'No documents match your search' : 'No documents yet'}>
          {filtered ? 'Try a different name or type.' : 'Upload a file to start asking questions.'}
        </Empty>
      )}

      {!loading && !error && (
        <ul className="space-y-2">
          {data?.items.map((doc) => (
            <li key={doc._id} className="card flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium break-all">{doc.name}</p>
                <p className="text-xs text-slate-500">
                  {doc.type.toUpperCase()} · {formatBytes(doc.size)}
                  {doc.pageCount ? ` · ${doc.pageCount} pages` : ''} · {formatDate(doc.uploadedAt)}
                </p>
              </div>
              <div className="flex gap-2">
                <Link className="btn" to={`/ask?document=${doc._id}`}>
                  Ask
                </Link>
                <button className="btn-quiet" onClick={() => setPreview(doc)}>
                  Preview
                </button>
                <button className="btn-quiet text-red-600" onClick={() => remove(doc)}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {data && <Pager page={page} pages={data.pages} onChange={setPage} />}
      {preview && <Preview doc={preview} onClose={() => setPreview(null)} />}
    </>
  );
}

function Preview({ doc, onClose }: { doc: Doc; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { data, error, loading } = useApi<{ preview: string; truncated: boolean }>(`/documents/${doc._id}`);

  // showModal provides the focus trap and Escape handling.
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  return (
    <dialog ref={ref} onClose={onClose} className="m-auto w-[min(48rem,95vw)] rounded-xl p-0 backdrop:bg-black/40">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 p-4">
        <h2 className="font-medium break-all">{doc.name}</h2>
        <button className="btn-quiet" onClick={() => ref.current?.close()}>
          Close
        </button>
      </div>
      <div className="max-h-[70vh] overflow-auto p-4 text-sm">
        {loading && <Spinner />}
        {error && <ErrorBox message={error} />}
        {data &&
          (doc.type === 'md' ? (
            <div className="markdown">
              <Markdown>{data.preview}</Markdown>
            </div>
          ) : (
            <pre className="font-sans break-words whitespace-pre-wrap">{data.preview}</pre>
          ))}
        {data?.truncated && <p className="mt-3 text-slate-400">Preview shortened.</p>}
      </div>
    </dialog>
  );
}
