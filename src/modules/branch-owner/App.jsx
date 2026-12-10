import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Dashboard from './pages/Dashboard.jsx';
import ModulePage from './pages/ModulePage.jsx';
import Reports from './pages/Reports.jsx';
import ExternalModule from './pages/ExternalModule.jsx';

// "/" is the dashboard; "/reports" the reports page; "/students", "/finance" ... open a module page.
export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="reports" element={<Reports />} />
        <Route path="finance" element={<ExternalModule id="finance" />} />
        <Route path="exam" element={<ExternalModule id="exam" />} />
        <Route path=":moduleId" element={<ModulePage />} />
      </Route>
    </Routes>
  );
}
