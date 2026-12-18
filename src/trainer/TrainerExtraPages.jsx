import React from 'react';
import ModulePage from './components/ModulePage';
import { TRAINER_EXTRA_MODULES } from './data/extraModules';

export const isTrainerExtraId = (id) =>
  TRAINER_EXTRA_MODULES.some((m) => m.id === id);

export default function TrainerExtraPage({ id }) {
  const config = TRAINER_EXTRA_MODULES.find((m) => m.id === id);
  if (!config) return null;
  return <ModulePage key={id} config={config} />;
}