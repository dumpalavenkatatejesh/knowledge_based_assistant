import Markdown from 'react-markdown';
import { formatDate } from '../lib/format';
import type { Conversation } from '../lib/types';

/** One question and its answer. react-markdown never renders raw HTML. */
export function Exchange({ item, showDocument, onDelete }: { item: Conversation; showDocument?: boolean; onDelete?: () => void }) {
  return (
    <article className="card">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span className="break-all">
          {showDocument && <strong className="text-slate-700">{item.documentName} · </strong>}
          {formatDate(item.createdAt)}
        </span>
        {onDelete && (
          <button className="cursor-pointer text-red-600 hover:underline" onClick={onDelete}>
            Delete
          </button>
        )}
      </div>
      <p className="mt-2 font-medium break-words">{item.question}</p>
      <div className="markdown mt-1 text-sm break-words text-slate-700">
        <Markdown>{item.answer}</Markdown>
      </div>
      {item.sources.length > 0 && (
        <details className="mt-2 text-xs text-slate-500">
          <summary className="cursor-pointer">Sections sent to the AI ({item.sources.length})</summary>
          <ul className="mt-1 space-y-1">
            {item.sources.map((s) => (
              <li key={s.index} className="rounded bg-slate-50 p-2 break-words">
                Section {s.index + 1}: {s.excerpt}…
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}
