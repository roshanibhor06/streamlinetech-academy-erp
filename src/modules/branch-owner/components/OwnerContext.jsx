import { createContext, useContext } from 'react';

// Small "message board" the Branch Owner screens use to talk to the main app (src/App.jsx).
//   onOpenFinance()  -> switch to the Finance screens (your teammate's work)
//   onOpenAccounts() -> switch to the Accounts / Ledger screens (your teammate's work)
//   onLogout()       -> log out
// The values are filled in by BranchOwnerApp.jsx. You normally never edit this file.
export const OwnerContext = createContext({});
export const useOwner = () => useContext(OwnerContext);
