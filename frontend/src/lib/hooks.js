import { useCallback, useEffect, useState } from "react";

export function useAsync(fn, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });


  const run = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await fn();
      setState({ data, loading: false, error: null });
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: e.message }));
    }
  }, deps);

  useEffect(() => {
    run();
  }, [run]);

  return { ...state, reload: run };
}

export function useForm(initial) {
  const [values, setValues] = useState(initial);
  const bind = (key) => ({
    value: values[key],
    onChange: (e) => setValues((s) => ({ ...s, [key]: e.target.value })),
  });
  return [values, setValues, bind];
}