import React from 'react';
import ModulePage from '../components/ModulePage';
import { LESSONS_CONFIG } from '../data/coreModules';

export default function Lessons() {
  return <ModulePage config={LESSONS_CONFIG} />;
}