# Beginner guide - where do I change things?

## Run it
```bash
npm install      # first time only
npm run dev      # open http://localhost:5500
```

## Folder map
```
src/
├── main.jsx              starts the app (you rarely touch this)
├── App.jsx               list of pages / URLs
├── config.js             sidebar menu items, user name, branch code, partner URLs
│
├── styles/               ALL the CSS (one topic per file)
│   ├── theme.css         ★ COLORS, sizes, radius, font  -> edit this for a new look
│   ├── colors.js         ★ same colors, used only by the charts
│   ├── base.css          page background, font, headings
│   ├── layout.css        sidebar, top bar, page heading, mobile menu
│   ├── buttons.css       buttons and links
│   ├── cards.css         white cards, dashboard numbers, quick links, info notes
│   ├── tables.css        tabs, search bar, table, status pills, paging
│   ├── forms-dialogs.css popup windows, form fields, toast message
│   ├── datepicker.css    calendar popup
│   ├── charts.css        chart legends, donut, bars
│   ├── print.css         print / PDF look
│   └── index.css         loads all the files above
│
├── components/           small reusable pieces (.jsx)
│   ├── Layout.jsx        frame: Sidebar + Topbar + page
│   ├── Sidebar.jsx       left dark menu
│   ├── Topbar.jsx        top white bar (search, bell, profile)
│   ├── Icon.jsx          all icons
│   ├── Charts.jsx        bar / line / donut charts
│   ├── DatePicker.jsx    date + time inputs
│   ├── RecordDialog.jsx  add / edit / view popup for any table
│   ├── ConfirmDialog.jsx "Are you sure?" popup
│   ├── ProfileDialog.jsx edit profile popup
│   ├── ProfileContext.jsx stores the profile
│   └── Toast.jsx         small message at the bottom
│
├── pages/                one file per screen
│   ├── Dashboard.jsx     home screen
│   ├── ModulePage.jsx    Students, Trainers, Courses ... (tabs + table)
│   ├── Reports.jsx       reports screen
│   └── ExternalModule.jsx "coming soon" / link to Finance & Exam
│
├── data/                 (.js) the content
│   ├── modules.js        tables, tabs and form fields of every module
│   ├── seeds.js          demo records
│   └── analytics.js      numbers used by dashboard & reports
│
├── services/api.js       talks to the backend (later: FastAPI)
└── utils/                small helpers: dates.js, csv.js
```

## Common changes

| I want to...                              | Open this file                 |
| ----------------------------------------- | ------------------------------ |
| Change the main blue / navy / any color   | `src/styles/theme.css`         |
| Match the chart colors to the new colors  | `src/styles/colors.js`         |
| Make the sidebar wider or top bar taller  | `src/styles/theme.css` (section 8) |
| Add / rename / remove a sidebar menu item | `src/config.js` (`NAV`)        |
| Change the logo text ("Streamline Tech")  | `src/components/Sidebar.jsx`   |
| Change the default user name / branch     | `src/config.js` (`PROFILE`)    |
| Change how a button looks                 | `src/styles/buttons.css`       |
| Change table / status-pill colors         | `src/styles/tables.css` (pill colors come from theme.css) |
| Add a field to a form or a column to a table | `src/data/modules.js`       |
| Change the dashboard cards or charts      | `src/pages/Dashboard.jsx`      |
| Set Finance / Account / Exam links (teammate's apps) | `src/config.js` (`FINANCE_URL`, `ACCOUNT_URL`, `EXAM_URL`) |

## Rules of thumb
* Colors: never type a color like `#3478C8` inside the other CSS files - use `var(--primary)`, so one change in `theme.css` updates everything.
* If you change a color in `theme.css`, also change it in `colors.js` (charts only).
* Mobile menu switches at 991px width (`layout.css`, bottom section).

The original technical README (features, API contract) is in `README.md`.

## Finance & Account (your teammate's work)
Their code is **not** inside this project. It runs as its own app, and our menu just opens its web address.

1. Put your teammate's project in its own folder (the `src.rar` you cloned is only the `src` part - it needs the
   usual `package.json`, `index.html`, `vite.config.js` from their repo) and run `npm install` then `npm run dev` there.
2. Look at the address it prints (usually `http://localhost:5173`).
3. Open `src/config.js` and make `FINANCE_URL` and `ACCOUNT_URL` equal to that address.
4. Click **Finance & Fees** or **Account settings** in the menu -> the browser goes to their app.
   (Dashboard "Finance" links and the fee cards do the same.)

When they put their app online, replace the address with the real one. Nothing else changes.
Both apps must be running at the same time while you test on your computer (two terminals).
