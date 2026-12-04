import { useEffect, useState } from "react";

export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

// Form state with live validation: an error shows after the field was touched and updates while typing.
export function useForm(initial, rules) {
  const [values, setValues] = useState(initial);
  const [touched, setTouched] = useState({});

  const errors = {};
  for (const k of Object.keys(rules)) {
    const m = rules[k](values[k], values);
    if (m) errors[k] = m;
  }

  const bind = (k) => ({
    name: k,
    value: values[k] ?? "",
    error: touched[k] ? errors[k] : "",
    onChange: (e) => setValues((v) => ({ ...v, [k]: e.target.value })),
    onBlur: () => setTouched((t) => ({ ...t, [k]: true }))
  });

  const validate = () => {
    setTouched(Object.fromEntries(Object.keys(rules).map((k) => [k, true])));
    return Object.keys(errors).length === 0;
  };

  return { values, setValues, bind, validate, errors };
}
