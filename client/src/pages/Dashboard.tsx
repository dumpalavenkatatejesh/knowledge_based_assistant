import { Link } from 'react-router-dom';
import { Empty, ErrorBox, Spinner } from '../components/ui';
import { formatBytes, formatDate } from '../lib/format';
import { useApi } from '../lib/hooks';
import type { Dashboard } from '../lib/types';

export function DashboardPage() {
  const { data, error, loading, reload } = useApi<Dashboard>('/dashboard');
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (loading || !data) return <Spinner />;

  const types = Object.entries(data.documentsByType)
    .map(([type, count]) => `${count} ${type.toUpperCase()}`)
    .join(' · ');
  const stats = [
    ['Total documents', data.totalDocuments, types || 'None yet'],
    ['Questions asked', data.totalQuestions, `${data.questionsThisWeek} in the last 7 days`],
    ['Storage used', formatBytes(data.storageBytes), 'Original file sizes'],
    ['Avg. response', data.averageResponseMs ? `${(data.averageResponseMs / 1000).toFixed(1)} s` : '—', 'Time to answer'],
  ];

  return (
    <>
      <h1 className="text-xl font-semibold">Dashboard</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([label, value, hint]) => (
          <div key={label} className="card">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="text-2xl font-semibold">{value}</p>
            <p className="text-xs text-slate-400">{hint}</p>
          </div>
        ))}
      </div>

      {data.totalDocuments === 0 && (
        <Empty title="Start by uploading a document">
          <Link className="text-indigo-600 hover:underline" to="/documents">
            Go to Documents
          </Link>
        </Empty>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card">
          <h2 className="mb-2 font-medium">Recent uploads</h2>
          {data.recentUploads.length === 0 && <p className="text-sm text-slate-500">Nothing uploaded yet.</p>}
          <ul className="divide-y divide-slate-100">
            {data.recentUploads.map((d) => (
              <li key={d._id} className="py-2 text-sm">
                <Link className="break-all hover:underline" to={`/ask?document=${d._id}`}>
                  {d.name}
                </Link>
                <p className="text-xs text-slate-400">{formatDate(d.uploadedAt)}</p>
              </li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h2 className="mb-2 font-medium">Recent questions</h2>
          {data.recentQuestions.length === 0 && <p className="text-sm text-slate-500">No questions yet.</p>}
          <ul className="divide-y divide-slate-100">
            {data.recentQuestions.map((c) => (
              <li key={c._id} className="py-2 text-sm">
                <p className="break-words">{c.question}</p>
                <p className="text-xs break-all text-slate-400">
                  {c.documentName} · {formatDate(c.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
