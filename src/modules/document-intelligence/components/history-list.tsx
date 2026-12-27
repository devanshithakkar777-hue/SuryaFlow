import { formatDateTime } from "@/lib/format";
import type { DocumentHistory } from "../queries";

/** Every recorded step for one document, newest first, and the copies it replaced. */
export function HistoryList({ history: { events, earlier } }: { history: DocumentHistory }) {
  return (
    <>
      <ol className="divide-y">
        {events.map((event, index) => (
          <li key={index} className="px-5 py-3">
            <p className="font-medium">{event.text}</p>
            {event.detail && <p className="break-words">{event.detail}</p>}
            <p className="text-xs text-muted-foreground">
              {event.actor}, <time dateTime={event.at}>{formatDateTime(event.at)}</time>
            </p>
          </li>
        ))}
      </ol>
      {earlier.length > 0 && (
        <div className="border-t bg-muted/50 px-5 py-4">
          <p className="font-medium">Earlier copies</p>
          <ul className="mt-1 space-y-1">
            {earlier.map((copy) => (
              <li key={copy.id}>
                {copy.url ? (
                  <a href={copy.url} target="_blank" rel="noreferrer" className="link break-all">
                    {copy.original_name}
                  </a>
                ) : (
                  copy.original_name
                )}
                <span className="text-xs text-muted-foreground">, uploaded {formatDateTime(copy.uploaded_at)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
