import React from 'react';
import ModulePage from './components/ModulePage';
import { SUMMARY, TRAINER_EXTRA_MODULES } from './data/extraModules';

export const isTrainerExtraId = (id) =>
  Boolean(id && TRAINER_EXTRA_MODULES && TRAINER_EXTRA_MODULES[id]);

export default function TrainerExtraPage({ id }) {
  const raw = TRAINER_EXTRA_MODULES?.[id];
  if (!raw) return null;

  const baseFields = (raw.fields || []).map((f) => ({
    ...f,
    name: f.name || f.key,
  }));
  const hasStatusField = baseFields.some((f) => f.name === 'status');
  const fields = hasStatusField
    ? baseFields
    : [...baseFields, { name: 'status', label: 'Status', type: 'status' }];

  const baseCols = (raw.columns || []).map((c) =>
    c.key === raw.searchKey && c.sub === undefined ? { ...c, sub: true } : c,
  );
  const hasStatusCol = baseCols.some((c) => c.key === 'status');
  const columns = hasStatusCol
    ? baseCols
    : [
        { key: 'id', label: 'Reference' },
        ...baseCols,
        { key: 'status', label: 'Status', type: 'status' },
      ];

  const config = {
    ...raw,
    data: raw.data || raw.initialItems || [],
    summary: raw.summary || SUMMARY,
    fields,
    columns,
  };

  return <ModulePage key={id} config={config} />;
}