import React from 'react';
import ModulePage from '../components/ModulePage';
import { ASSIGNMENTS_CONFIG } from '../data/coreModules';

export default function Assignments() {
  return <ModulePage config={ASSIGNMENTS_CONFIG} />;
}