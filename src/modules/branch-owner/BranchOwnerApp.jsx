import { MemoryRouter } from 'react-router-dom';
import App from './App.jsx';
import { ToastProvider } from './components/Toast.jsx';
import { ProfileProvider } from './components/ProfileContext.jsx';
import { OwnerContext } from './components/OwnerContext.jsx';
import './styles/index.css';

// ============================================================================
//  BRANCH OWNER MODULE  -  the one entry point used by the main app (src/App.jsx).
//
//  It works exactly like src/modules/super-admin/SuperAdminApp.jsx:
//     if (loggedInUser.role === 'Branch Owner')  ->  show this.
//
//  Props (all given by src/App.jsx):
//     user             the logged-in user  (name, branch ...)
//     onLogout         called by the "Log out" button
//     onOpenFinance    called when "Finance & Fees" is clicked  -> shows the Finance screens
//     onOpenAccounts   called when "Accounts" is clicked        -> shows the Ledger screens
//
//  MemoryRouter = this module has its own page-to-page navigation inside, without
//  touching the browser address bar (the main app does not use addresses either).
//  className "bo-app" = all Branch Owner CSS is limited to this box (see styles/*.css).
// ============================================================================
export default function BranchOwnerApp({ user, onLogout, onOpenFinance, onOpenAccounts }) {
  const seed = user ? { name: user.name, branch: user.branch, email: user.email } : undefined;

  return (
    <div className="bo-app">
      <MemoryRouter>
        <ToastProvider>
          <ProfileProvider seed={seed}>
            <OwnerContext.Provider value={{ onLogout, onOpenFinance, onOpenAccounts }}>
              <App />
            </OwnerContext.Provider>
          </ProfileProvider>
        </ToastProvider>
      </MemoryRouter>
    </div>
  );
}
