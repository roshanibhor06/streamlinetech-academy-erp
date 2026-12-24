export function tabIcon(label) {
  const text = String(label || '').toLowerCase();

  if (/finance|fee|payment|account|financial|ledger|payroll/.test(text)) return 'wallet';
  if (/trainer|faculty/.test(text)) return 'userplus';
  if (/student|admission|transfer|grievance|support/.test(text)) return 'users';
  if (/course|batch|syllabus|curriculum/.test(text)) return 'book';
  if (/attendance|assignment|assessment|audit|inspection|performance|monitor/.test(text)) return 'check';
  if (/timetable|schedule|calendar/.test(text)) return 'cal';
  if (/notification|announcement|communication|message|grievance|quer/.test(text)) return 'msg';
  if (/report|analytics|summary|trend|chart|score/.test(text)) return 'chart';
  if (/operation|classroom|lab|equipment|building/.test(text)) return 'building';
  if (/document|certificate|record/.test(text)) return 'file';
  if (/development|project|placement|workshop/.test(text)) return 'cap';

  return 'file';
}
