// Curated 5-question assessment banks used to automatically determine a student's
// Technical Skill level (0%, 20%, 40%, 60%, 80%, 100%).

export const SUGGESTED_TECH_SKILLS = [
  { name: "JavaScript", category: "Frontend" },
  { name: "TypeScript", category: "Frontend" },
  { name: "Node.js", category: "Backend" },
  { name: "Java", category: "Programming" },
  { name: "Docker", category: "Tools" },
  { name: "MongoDB", category: "Database" },
];

export const SUGGESTED_SOFT_SKILLS = [
  { name: "Public Speaking" },
  { name: "Adaptability" },
  { name: "Critical Thinking" },
  { name: "Conflict Resolution" },
  { name: "Emotional Intelligence" },
  { name: "Decision Making" },
];

const QUESTION_BANKS = {
  python: [
    {
      id: "py1",
      text: "Which Python data structure preserves insertion order and stores unique values?",
      options: ["tuple", "dict.fromkeys()", "set", "list"],
      answer: 2,
    },
    {
      id: "py2",
      text: "What is the output of [x * 2 for x in range(3)]?",
      options: ["[0, 2, 4]", "[2, 4, 6]", "[0, 1, 2]", "(0, 2, 4)"],
      answer: 0,
    },
    {
      id: "py3",
      text: "Which keyword defines a generator function in Python?",
      options: ["return", "async", "yield", "lambda"],
      answer: 2,
    },
    {
      id: "py4",
      text: "What does the 'with' statement ensure when opening a file?",
      options: [
        "Faster disk reads",
        "Automatic resource cleanup when the block exits",
        "Encrypted file writes",
        "Multithreaded access",
      ],
      answer: 1,
    },
    {
      id: "py5",
      text: "What is the time complexity of looking up a key in a Python dict on average?",
      options: ["O(n)", "O(log n)", "O(1)", "O(n log n)"],
      answer: 2,
    },
  ],
  react: [
    {
      id: "re1",
      text: "Which hook is best suited for managing local component state?",
      options: ["useEffect", "useState", "useMemo", "useContext"],
      answer: 1,
    },
    {
      id: "re2",
      text: "Why should list items have a stable 'key' prop in React?",
      options: [
        "To style elements automatically",
        "To help React match elements across renders efficiently",
        "To make props mutable",
        "To disable re-rendering",
      ],
      answer: 1,
    },
    {
      id: "re3",
      text: "When does useEffect(fn, []) run in a mounted component?",
      options: [
        "On every state change",
        "Only after the initial render",
        "Before the DOM updates",
        "Never",
      ],
      answer: 1,
    },
    {
      id: "re4",
      text: "What triggers a React functional component to re-render?",
      options: [
        "Mutating a plain local variable",
        "Updating state via its setter or receiving new props",
        "Changing a CSS class manually",
        "Calling console.log",
      ],
      answer: 1,
    },
    {
      id: "re5",
      text: "Which hook memoizes a function reference across re-renders?",
      options: ["useCallback", "useRef", "useReducer", "useId"],
      answer: 0,
    },
  ],
  sql: [
    {
      id: "sq1",
      text: "Which SQL clause filters groups after GROUP BY aggregation?",
      options: ["WHERE", "HAVING", "ORDER BY", "DISTINCT"],
      answer: 1,
    },
    {
      id: "sq2",
      text: "Which JOIN returns all rows from the left table and matching rows from the right table?",
      options: ["INNER JOIN", "LEFT JOIN", "RIGHT JOIN", "CROSS JOIN"],
      answer: 1,
    },
    {
      id: "sq3",
      text: "What constraint guarantees every value in a column is unique and non-null?",
      options: ["FOREIGN KEY", "CHECK", "PRIMARY KEY", "DEFAULT"],
      answer: 2,
    },
    {
      id: "sq4",
      text: "What is the primary purpose of a database index?",
      options: [
        "Compress table backups",
        "Speed up query lookups at the cost of extra write/storage overhead",
        "Encrypt column values",
        "Remove duplicate rows automatically",
      ],
      answer: 1,
    },
    {
      id: "sq5",
      text: "Which normal form removes transitive dependencies on non-key attributes?",
      options: ["1NF", "2NF", "3NF", "UNF"],
      answer: 2,
    },
  ],
  javascript: [
    {
      id: "js1",
      text: "What does Array.prototype.map() return?",
      options: [
        "The original mutated array",
        "A new array of the same length with transformed items",
        "A boolean",
        "Only filtered elements",
      ],
      answer: 1,
    },
    {
      id: "js2",
      text: "Which operator checks both value and type without coercion?",
      options: ["==", "===", "!=", "="],
      answer: 1,
    },
    {
      id: "js3",
      text: "What does 'await' pause inside an async function?",
      options: [
        "The entire browser UI thread",
        "Execution of that async function until the Promise settles",
        "All network requests",
        "Garbage collection",
      ],
      answer: 1,
    },
    {
      id: "js4",
      text: "What is a closure in JavaScript?",
      options: [
        "A syntax error in a loop",
        "A function retaining access to its lexical outer scope",
        "A way to seal objects against JSON parsing",
        "An immediately terminated Promise",
      ],
      answer: 1,
    },
    {
      id: "js5",
      text: "Which queue runs Promise .then() callbacks before the next macrotask?",
      options: [
        "Callback stack",
        "Microtask queue",
        "Render tree",
        "Web Worker queue",
      ],
      answer: 1,
    },
  ],
  htmlcss: [
    {
      id: "hc1",
      text: "Which CSS layout model excels at two-dimensional rows and columns?",
      options: ["Float", "CSS Grid", "Inline-block", "Position sticky"],
      answer: 1,
    },
    {
      id: "hc2",
      text: "What does box-sizing: border-box include inside an element's declared width?",
      options: [
        "Content only",
        "Content, padding, and border",
        "Margin and border",
        "Margin only",
      ],
      answer: 1,
    },
    {
      id: "hc3",
      text: "Which HTML element improves accessibility for the main page navigation?",
      options: ["<div class='nav'>", "<section>", "<nav>", "<span>"],
      answer: 2,
    },
    {
      id: "hc4",
      text: "Which selector has the highest CSS specificity?",
      options: ["div p", ".card-title", "#header-logo", "*"],
      answer: 2,
    },
    {
      id: "hc5",
      text: "Which flex property distributes space along the main axis?",
      options: [
        "align-items",
        "justify-content",
        "flex-wrap",
        "place-self",
      ],
      answer: 1,
    },
  ],
  backend: [
    {
      id: "be1",
      text: "Which HTTP status code indicates a resource was successfully created?",
      options: ["200 OK", "201 Created", "204 No Content", "400 Bad Request"],
      answer: 1,
    },
    {
      id: "be2",
      text: "Which HTTP method is idempotent and intended to replace a full resource?",
      options: ["POST", "PUT", "CONNECT", "PATCH"],
      answer: 1,
    },
    {
      id: "be3",
      text: "Where are JWT bearer tokens typically sent in REST API requests?",
      options: [
        "URL fragment only",
        "Authorization HTTP header",
        "HTML meta tag",
        "CSS header",
      ],
      answer: 1,
    },
    {
      id: "be4",
      text: "Which HTTP status code should be returned when authentication fails?",
      options: ["401 Unauthorized", "404 Not Found", "409 Conflict", "500 Error"],
      answer: 0,
    },
    {
      id: "be5",
      text: "What does rate limiting protect an API endpoint against?",
      options: [
        "CSS overflow",
        "Abusive traffic spikes and brute-force requests",
        "Slow SQL joins",
        "Missing favicon files",
      ],
      answer: 1,
    },
  ],
  data: [
    {
      id: "da1",
      text: "In Pandas, which method removes rows containing missing (NaN) values?",
      options: ["fillna()", "dropna()", "isna()", "replace()"],
      answer: 1,
    },
    {
      id: "da2",
      text: "Which Pandas object represents a 2-dimensional labeled table?",
      options: ["Series", "DataFrame", "Ndarray", "Tuple"],
      answer: 1,
    },
    {
      id: "da3",
      text: "What does df.groupby('dept')['salary'].mean() compute?",
      options: [
        "Total rows in the dataset",
        "Average salary per department",
        "Median across all columns",
        "Sorted department names",
      ],
      answer: 1,
    },
    {
      id: "da4",
      text: "Which statistic is least sensitive to extreme outliers?",
      options: ["Mean", "Median", "Range", "Sum"],
      answer: 1,
    },
    {
      id: "da5",
      text: "Why normalize features before distance-based clustering or k-NN?",
      options: [
        "To delete categorical columns",
        "So large-scale features do not dominate distance calculations",
        "To double dataset size",
        "To convert JSON to XML",
      ],
      answer: 1,
    },
  ],
  tools: [
    {
      id: "tl1",
      text: "Which Git command creates and switches to a new branch in one step?",
      options: [
        "git branch -d feat",
        "git checkout -b feat",
        "git merge feat",
        "git fetch origin",
      ],
      answer: 1,
    },
    {
      id: "tl2",
      text: "What is the purpose of 'git rebase' compared to 'git merge'?",
      options: [
        "Deletes remote tags",
        "Replays commits on top of another base branch for a linear history",
        "Encrypts commit messages",
        "Discards untracked files",
      ],
      answer: 1,
    },
    {
      id: "tl3",
      text: "Which file tells Git which untracked build files or secrets not to commit?",
      options: [".gitkeep", ".gitignore", "package.json", "README.md"],
      answer: 1,
    },
    {
      id: "tl4",
      text: "In container tooling like Docker, what defines the image build steps?",
      options: ["docker-compose.lock", "Dockerfile", ".env", "Makefile.sys"],
      answer: 1,
    },
    {
      id: "tl5",
      text: "What does a CI pipeline typically run automatically on every pull request?",
      options: [
        "Manual desktop screenshots",
        "Automated linting, tests, and build verification",
        "Hard drive defragmentation",
        "Database table truncation in production",
      ],
      answer: 1,
    },
  ],
  programming: [
    {
      id: "pr1",
      text: "What is the worst-case time complexity of binary search on a sorted array?",
      options: ["O(1)", "O(log n)", "O(n)", "O(n^2)"],
      answer: 1,
    },
    {
      id: "pr2",
      text: "Which data structure operates in FIFO (First-In, First-Out) order?",
      options: ["Stack", "Queue", "Binary Heap", "Hash Set"],
      answer: 1,
    },
    {
      id: "pr3",
      text: "What principle states a function or module should have one clear responsibility?",
      options: [
        "Single Responsibility Principle",
        "Circular Inheritance",
        "Global State Mutation",
        "Busy Waiting",
      ],
      answer: 0,
    },
    {
      id: "pr4",
      text: "Why write unit tests around pure business-logic functions?",
      options: [
        "To slow down compilation",
        "To verify expected behavior and catch regressions early",
        "To skip code reviews",
        "To avoid using version control",
      ],
      answer: 1,
    },
    {
      id: "pr5",
      text: "What happens if recursive calls never reach a base case?",
      options: [
        "The compiler optimizes it to O(1)",
        "The call stack overflows",
        "It returns null automatically",
        "It converts to a loop silently",
      ],
      answer: 1,
    },
  ],
};

const CATEGORY_BANK_MAP = {
  Programming: "programming",
  Frontend: "javascript",
  Backend: "backend",
  Database: "sql",
  Data: "data",
  Tools: "tools",
  Other: "programming",
};

const SOFT_QUESTION_BANKS = {
  communication: [
    {
      id: "cm1",
      text: "When presenting a technical update to non-technical stakeholders, what is most effective?",
      options: [
        "Focus purely on low-level code syntax",
        "Connect the update to user impact and clear next steps",
        "Speak as quickly as possible to save time",
        "Skip questions until the end of the month",
      ],
      answer: 1,
    },
    {
      id: "cm2",
      text: "What is the best practice when receiving constructive feedback during a review?",
      options: [
        "Interrupt immediately to defend every choice",
        "Listen carefully, ask clarifying questions, and note action items",
        "Ignore comments unless they come in an email",
        "Agree verbally without making changes",
      ],
      answer: 1,
    },
    {
      id: "cm3",
      text: "When writing an asynchronous message to ask a teammate for help, what should you include?",
      options: [
        "Only 'Hi, are you free?'",
        "Context, what you already tried, and the specific blocker",
        "A 10-page unformatted log dump with no summary",
        "Urgent tags without explaining the issue",
      ],
      answer: 1,
    },
    {
      id: "cm4",
      text: "Active listening during a team discussion means:",
      options: [
        "Preparing your reply while others talk",
        "Checking notifications while nodding",
        "Summarizing key points to confirm shared understanding",
        "Speaking only when you disagree",
      ],
      answer: 2,
    },
    {
      id: "cm5",
      text: "How should you handle discovering you missed an important requirement in an email?",
      options: [
        "Wait until someone notices",
        "Acknowledge it promptly, share the impact, and propose an updated plan",
        "Blame unclear wording silently",
        "Delete the earlier thread",
      ],
      answer: 1,
    },
  ],
  teamwork: [
    {
      id: "tw1",
      text: "If a teammate is falling behind on a shared sprint deadline, what helps the team most?",
      options: [
        "Watch without saying anything until demo day",
        "Offer to pair, help unblock them, or coordinate task rebalancing early",
        "Reassign their task without telling them",
        "Escalate immediately without talking to them first",
      ],
      answer: 1,
    },
    {
      id: "tw2",
      text: "When two teammates disagree on an implementation approach, what resolves it best?",
      options: [
        "Let the loudest person decide",
        "Compare trade-offs objectively against project goals and constraints",
        "Implement both separately without merging",
        "Postpone the decision indefinitely",
      ],
      answer: 1,
    },
    {
      id: "tw3",
      text: "Why is documenting shared conventions (branch naming, PR checklists) valuable in a team?",
      options: [
        "It replaces the need for communication",
        "It reduces friction, avoids repeated mistakes, and helps everyone collaborate smoothly",
        "It prevents anyone from suggesting improvements",
        "It slows down onboarding intentionally",
      ],
      answer: 1,
    },
    {
      id: "tw4",
      text: "During peer code or design reviews, how should feedback be phrased?",
      options: [
        "Directed at the person rather than the work",
        "Specific, respectful, and focused on clarity and quality",
        "Vague one-word disapproval",
        "Only praising without checking edge cases",
      ],
      answer: 1,
    },
    {
      id: "tw5",
      text: "What builds high psychological safety and trust inside a project group?",
      options: [
        "Hiding errors until release",
        "Admitting mistakes openly, sharing credit, and honoring commitments",
        "Working in complete isolation",
        "Keeping useful shortcuts secret",
      ],
      answer: 1,
    },
  ],
  leadership: [
    {
      id: "ld1",
      text: "When leading a new project kickoff, what is the strongest first step?",
      options: [
        "Assign tasks randomly without explaining the goal",
        "Align the team on clear goals, ownership, and realistic milestones",
        "Do all the core work yourself to be safe",
        "Skip defining roles until week three",
      ],
      answer: 1,
    },
    {
      id: "ld2",
      text: "Effective delegation requires:",
      options: [
        "Handing over a task with clear expectations, context, and support without micromanaging",
        "Delegating only boring tasks and taking credit",
        "Never checking progress until the final hour",
        "Redoing a teammate's work quietly without feedback",
      ],
      answer: 0,
    },
    {
      id: "ld3",
      text: "How should a team lead handle shifting requirements mid-project?",
      options: [
        "Hide the change to avoid stress",
        "Assess scope/deadline impact transparently and reprioritize with stakeholders",
        "Ask everyone to work twice as fast with the same scope",
        "Ignore the new requirement",
      ],
      answer: 1,
    },
    {
      id: "ld4",
      text: "When a team member delivers great work under pressure, a good leader should:",
      options: [
        "Keep praise private and criticize minor flaws publicly",
        "Recognize their contribution specifically and publicly",
        "Raise expectations silently without acknowledgment",
        "Take ownership of the outcome alone",
      ],
      answer: 1,
    },
    {
      id: "ld5",
      text: "What characterizes accountability in leadership?",
      options: [
        "Blaming external factors for every delay",
        "Taking ownership of team outcomes and turning setbacks into process improvements",
        "Avoiding difficult conversations",
        "Making decisions without team input ever",
      ],
      answer: 1,
    },
  ],
  timeManagement: [
    {
      id: "tm1",
      text: "When you have 4 urgent-looking assignments due this week, what should you do first?",
      options: [
        "Start whichever email arrived last",
        "Prioritize by deadline, impact, and effort, then time-block work",
        "Switch between all four every 10 minutes",
        "Wait for a deadline reminder",
      ],
      answer: 1,
    },
    {
      id: "tm2",
      text: "What is the main advantage of breaking a large task into smaller milestones?",
      options: [
        "It hides total effort",
        "It makes progress measurable, reveals blockers early, and reduces procrastination",
        "It doubles total work",
        "It eliminates testing",
      ],
      answer: 1,
    },
    {
      id: "tm3",
      text: "How should you estimate time for an unfamiliar technical task?",
      options: [
        "Assume best-case zero bugs",
        "Break it into steps and include a realistic buffer for debugging and review",
        "Copy someone else's unrelated estimate",
        "Skip estimating completely",
      ],
      answer: 1,
    },
    {
      id: "tm4",
      text: "What reduces context-switching productivity loss the most?",
      options: [
        "Keeping 5 chat tabs and notifications active during deep work",
        "Batching messages and dedicating focused uninterrupted blocks",
        "Starting three new tasks before finishing one",
        "Checking email every two minutes",
      ],
      answer: 1,
    },
    {
      id: "tm5",
      text: "If you realize mid-week you will miss a target date, when should you communicate?",
      options: [
        "After the deadline passes",
        "As soon as the risk is clear, with a revised plan",
        "Only if directly asked",
        "Submit incomplete work without a note",
      ],
      answer: 1,
    },
  ],
  problemSolving: [
    {
      id: "ps1",
      text: "When facing a complex recurring bug or problem, what is the best initial step?",
      options: [
        "Change random settings until it disappears",
        "Reproduce it reliably and isolate the root cause before applying a fix",
        "Rewrite the whole project immediately",
        "Ignore it if it happens only sometimes",
      ],
      answer: 1,
    },
    {
      id: "ps2",
      text: "Why evaluate multiple candidate solutions before committing to one?",
      options: [
        "To delay delivery forever",
        "To balance trade-offs like simplicity, maintainability, and risk",
        "To pick the most complicated option",
        "To avoid documenting decisions",
      ],
      answer: 1,
    },
    {
      id: "ps3",
      text: "Critical thinking when reviewing claims or metrics involves:",
      options: [
        "Accepting the first chart at face value",
        "Checking underlying assumptions, data sources, and edge cases",
        "Agreeing with popular opinion automatically",
        "Ignoring contradicting evidence",
      ],
      answer: 1,
    },
    {
      id: "ps4",
      text: "After solving a difficult issue, what creates lasting value?",
      options: [
        "Forgetting how it happened",
        "Documenting the root cause and adding a check/test so it does not recur",
        "Keeping the fix secret",
        "Deleting related logs",
      ],
      answer: 1,
    },
    {
      id: "ps5",
      text: "How do you adapt effectively when an unexpected constraint blocks your original plan?",
      options: [
        "Stop working until someone removes the constraint",
        "Reframe the goal, explore alternative paths, and validate quickly",
        "Complain without proposing alternatives",
        "Pretend the constraint does not exist",
      ],
      answer: 1,
    },
  ],
};

export function getSkillAssessmentQuestions(
  skillName = "",
  category = "",
  kind = "technical",
) {
  const s = String(skillName).toLowerCase();

  if (kind === "soft") {
    if (
      s.includes("communicat") ||
      s.includes("speak") ||
      s.includes("present") ||
      s.includes("listen") ||
      s.includes("negotiat")
    ) {
      return SOFT_QUESTION_BANKS.communication;
    }
    if (
      s.includes("team") ||
      s.includes("collab") ||
      s.includes("conflict") ||
      s.includes("empathy") ||
      s.includes("emotion")
    ) {
      return SOFT_QUESTION_BANKS.teamwork;
    }
    if (
      s.includes("leader") ||
      s.includes("mentor") ||
      s.includes("manage") && !s.includes("time")
    ) {
      return SOFT_QUESTION_BANKS.leadership;
    }
    if (s.includes("time") || s.includes("priorit") || s.includes("organiz")) {
      return SOFT_QUESTION_BANKS.timeManagement;
    }
    return SOFT_QUESTION_BANKS.problemSolving;
  }

  if (s.includes("python")) return QUESTION_BANKS.python;
  if (s.includes("react")) return QUESTION_BANKS.react;
  if (s.includes("sql") || s.includes("postgres") || s.includes("mysql") || s.includes("mongo"))
    return QUESTION_BANKS.sql;
  if (s.includes("html") || s.includes("css") || s.includes("tailwind") || s.includes("bootstrap"))
    return QUESTION_BANKS.htmlcss;
  if (s.includes("javascript") || s.includes("typescript") || s === "js" || s === "ts")
    return QUESTION_BANKS.javascript;
  if (s.includes("git") || s.includes("docker") || s.includes("ci") || s.includes("linux"))
    return QUESTION_BANKS.tools;
  if (s.includes("api") || s.includes("rest") || s.includes("node") || s.includes("express") || s.includes("spring"))
    return QUESTION_BANKS.backend;
  if (s.includes("panda") || s.includes("data") || s.includes("numpy") || s.includes("analytics"))
    return QUESTION_BANKS.data;

  const fallbackKey = CATEGORY_BANK_MAP[category] || "programming";
  return QUESTION_BANKS[fallbackKey];
}
