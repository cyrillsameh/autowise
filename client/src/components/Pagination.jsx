export default function Pagination({ page, pages, total, onPage }) {
  if (!total) return null;

  return (
    <nav className="pager" aria-label="Pagination">
      <button type="button" className="btn ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <span aria-live="polite">Page {page} of {pages} · {total} result{total === 1 ? "" : "s"}</span>
      <button type="button" className="btn ghost" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </nav>
  );
}
