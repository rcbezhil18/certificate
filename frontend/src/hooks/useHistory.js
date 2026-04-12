import { useMemo, useState } from "react";

export default function useHistory(initial) {
  const [state, setState] = useState({ stack: [initial], index: 0 });
  const present = state.stack[state.index];

  const set = (value) => {
    setState((prev) => {
      const sliced = prev.stack.slice(0, prev.index + 1);
      return { stack: [...sliced, value], index: prev.index + 1 };
    });
  };

  const undo = () =>
    setState((prev) => ({
      ...prev,
      index: Math.max(0, prev.index - 1),
    }));
  const redo = () =>
    setState((prev) => ({
      ...prev,
      index: Math.min(prev.stack.length - 1, prev.index + 1),
    }));

  return useMemo(
    () => ({ present, set, undo, redo, canUndo: state.index > 0, canRedo: state.index < state.stack.length - 1 }),
    [present, state.index, state.stack.length]
  );
}
