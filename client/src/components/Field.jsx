import { useId } from "react";

// A labelled input / select with its error message tied to it for screen readers.
export default function Field({ label, error, hint, as: Tag = "input", className = "", children, ...props }) {
  const id = useId();

  return (
    <div className={"field " + className}>
      <label htmlFor={id}>{label}</label>
      <Tag id={id} aria-invalid={error ? "true" : "false"} aria-describedby={error ? id + "-err" : undefined} {...props}>
        {children}
      </Tag>
      {hint && !error ? <small className="hint">{hint}</small> : null}
      {error ? (
        <small className="error" id={id + "-err"}>
          {error}
        </small>
      ) : null}
    </div>
  );
}
