import React from 'react';
import ModulePage from '../components/ModulePage';
import { STUDENTS_CONFIG } from '../data/coreModules';

export default function Students() {
  return <ModulePage config={STUDENTS_CONFIG} />;
}