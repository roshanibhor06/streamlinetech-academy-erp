import React from 'react';
import ModulePage from '../components/ModulePage';
import { ATTENDANCE_CONFIG } from '../data/coreModules';

export default function Attendance() {
  return <ModulePage config={ATTENDANCE_CONFIG} />;
}