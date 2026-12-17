import { useCallback, useState } from "react";

// Gives a page add / update / remove on a list held in memory.
// Later, these functions can call the Spring Boot API instead.

export default function useLocalList(initialItems = []) {
  const [items, setItems] = useState(initialItems);

  const add = useCallback((item) => {
    const created = {
      ...item,
      id: item.id ?? `${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
    };
    setItems((prev) => [created, ...prev]);
    return created;
  }, []);

  const update = useCallback((id, changes) => {
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, ...changes } : i)),
    );
  }, []);

  const remove = useCallback((id) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  return { items, setItems, add, update, remove };
}
