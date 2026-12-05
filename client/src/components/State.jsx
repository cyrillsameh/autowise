export function Loading({ label = "Loading..." }) {
  return <p className="state" role="status"><span className="spinner" aria-hidden="true" /> {label}</p>;
}

export function ErrorBox({ message, onRetry }) {
  return (
    <div className="state error-box" role="alert">
      <p>{message}</p>
      {onRetry ? <button type="button" className="btn ghost" onClick={onRetry}>Try again</button> : null}
    </div>
  );
}

export function Empty({ children }) {
  return <p className="state muted">{children}</p>;
}
