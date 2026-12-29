import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Exchange } from '../components/Exchange';
import { Empty, ErrorBox, Spinner } from '../components/ui';
import { api, query } from '../lib/api';
import { useApi } from '../lib/hooks';
import type { Conversation, Doc, Page } from '../lib/types';

export function Ask() {
  const [params, setParams] = useSearchParams();
  const documents = useApi<Page<Doc>>('/documents?limit=50&sort=newest');

  if (documents.error) return <ErrorBox message={documents.error} onRetry={documents.reload} />;
  if (!documents.data) return <Spinner />;
  const items = documents.data.items;
  if (items.length === 0) {
    return (
      <Empty title="Upload a document first">
        <Link className="text-indigo-600 hover:underline" to="/documents">
          Go to Documents
        </Link>
      </Empty>
    );
  }

  const selected = params.get('document') ?? items[0]._id;

  return (
    <>
      <h1 className="text-xl font-semibold">Ask a question</h1>
      <label className="block text-sm">
        Document
        <select className="field mt-1" value={selected} onChange={(e) => setParams({ document: e.target.value })}>
          {items.map((d) => (
            <option key={d._id} value={d._id}>
              {d.name}
            </option>
          ))}
        </select>
      </label>
      {/* key gives each document its own question box and thread */}
      <Thread key={selected} documentId={selected} />
    </>
  );
}

function Thread({ documentId }: { documentId: string }) {
  const history = useApi<Page<Conversation>>(`/history${query({ documentId, limit: 20 })}`);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');

  async function ask(event: FormEvent) {
    event.preventDefault();
    setAsking(true);
    setError('');
    try {
      await api('/ask', { method: 'POST', body: { documentId, question } });
      setQuestion('');
      history.reload();
    } catch (err) {
      setError((err as Error).message); // the question stays in the box for a retry
    } finally {
      setAsking(false);
    }
  }

  return (
    <>
      <form onSubmit={ask} className="flex flex-col gap-2 sm:flex-row">
        <input
          className="field"
          aria-label="Your question"
          placeholder="What is the leave policy?"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          required
          minLength={3}
          maxLength={1000}
        />
        <button className="btn shrink-0" disabled={asking}>
          {asking ? 'Thinking…' : 'Ask'}
        </button>
      </form>
      {error && <ErrorBox message={error} />}
      {asking && <Spinner label="Reading the document…" />}
      {history.error && <ErrorBox message={history.error} onRetry={history.reload} />}
      {!history.data && history.loading && <Spinner />}
      {history.data?.items.length === 0 && !asking && (
        <Empty title="No questions about this document yet">Answers will appear here.</Empty>
      )}
      {history.data?.items.map((item) => <Exchange key={item._id} item={item} />)}
      {history.data && history.data.pages > 1 && (
        <Link className="text-sm text-indigo-600 hover:underline" to="/history">
          See older conversations
        </Link>
      )}
    </>
  );
}
