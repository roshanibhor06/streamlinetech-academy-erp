# Branch Owner module - beginner guide

This folder is the whole Branch Owner area. It is plugged into the main app exactly like
`src/modules/super-admin/`:  when a user with role **Branch Owner** logs in, `src/App.jsx` shows
`BranchOwnerApp.jsx`.

## Where do I change things?

| I want to...                                   | Open this file                                   |
| ---------------------------------------------- | ------------------------------------------------ |
| Change colors (blue, navy, status colors)      | `styles/theme.css`  (and `styles/colors.js` for charts) |
| Change sidebar / top bar look                  | `styles/layout.css`                              |
| Change buttons, cards, tables, popups          | `styles/buttons.css`, `cards.css`, `tables.css`, `forms-dialogs.css` |
| Add / rename / remove a sidebar menu item      | `config.js` (`NAV`)                              |
| Add a column or a form field to a table        | `data/modules.js`                                |
| Change demo records                            | `data/seeds.js`                                  |
| Change dashboard cards / charts                | `pages/Dashboard.jsx`                            |
| Set the Examination module address             | `config.js` (`EXAM_URL`)                         |
| Change what "Finance & Fees" / "Accounts" open | `src/App.jsx` (`onOpenFinance`, `onOpenAccounts`) |

## Folder map
```
branch-owner/
├── BranchOwnerApp.jsx   the entry point used by src/App.jsx
├── App.jsx              list of Branch Owner pages
├── config.js            menu items, default profile, Examination address
├── styles/              all CSS (theme.css = colors)
├── components/          Sidebar, Topbar, DatePicker, dialogs, charts, icons ...
├── pages/               Dashboard, ModulePage (all tables), Reports, ExternalModule
├── data/                modules.js (tables/fields), seeds.js (demo data), analytics.js
├── services/api.js      saves data (browser now, FastAPI later)
└── utils/               dates.js, csv.js
```

## Good to know
* **All CSS here is limited to the Branch Owner area** (`.bo-app`). Every CSS file is wrapped in
  `.bo-app { ... }`, so it can never change how Super Admin / Finance pages look. Keep that first
  and last line when you edit a CSS file.
* Colors: use `var(--primary)` etc. in CSS, never type a color code, so one change in `theme.css` updates everything.
* **Finance & Fees** and **Accounts** are not copied here: they switch to your teammate's Finance screens
  in the same app (a "Back to Branch Owner" button brings you back).
* Demo data is stored in the browser (localStorage, keys start with `erp2:`). Dashboard has a
  "reset demo data" option.
