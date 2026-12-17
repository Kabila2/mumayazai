import {
  todayISO, parseDueDate, daysUntilDue, dueState, formatDue, validateHomework,
  isAssignedTo, homeworkForStudent, homeworkForTeacher, submissionOf, studentStatus,
  sortByDue, createHomework, submitHomework, reviewSubmission, deleteHomework,
  readHomework, writeHomework, MAX_TITLE
} from './homeworkModel';

const NOW = new Date(2026, 11, 17, 15, 30); // 17 Dec 2026, afternoon, local time
const TEACHER = { email: 'mr.k@example.com', name: 'Mr Karim' };
const SARA = { email: 'sara@example.com', name: 'Sara' };

const base = () => createHomework([], {
  title: '  Letters with ب ',
  description: ' Write three words ',
  dueDate: '2026-12-20',
  assignedTo: 'all'
}, TEACHER, NOW);

describe('due dates are local calendar days', () => {
  it('parses YYYY-MM-DD without a time-zone shift', () => {
    const d = parseDueDate('2026-12-20');
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 11, 20]);
  });

  it('rejects malformed dates', () => {
    expect(parseDueDate('20/12/2026')).toBeNull();
    expect(parseDueDate('')).toBeNull();
  });

  it('counts whole days from today', () => {
    expect(todayISO(NOW)).toBe('2026-12-17');
    expect(daysUntilDue('2026-12-17', NOW)).toBe(0);
    expect(daysUntilDue('2026-12-18', NOW)).toBe(1);
    expect(daysUntilDue('2026-12-16', NOW)).toBe(-1);
  });

  it('names the state calmly', () => {
    expect(dueState('2026-12-16', NOW)).toBe('overdue');
    expect(dueState('2026-12-17', NOW)).toBe('today');
    expect(dueState('2026-12-19', NOW)).toBe('soon');
    expect(dueState('2026-12-25', NOW)).toBe('later');
    expect(dueState(undefined, NOW)).toBe('none');
  });

  it('formats with Latin digits in both languages', () => {
    expect(formatDue('2026-12-20', 'en')).toMatch(/20/);
    expect(formatDue('2026-12-20', 'ar')).toMatch(/20/);
  });
});

describe('validateHomework', () => {
  it('needs a title, a description and a date', () => {
    expect(validateHomework({}, NOW)).toEqual({ title: 'required', description: 'required', dueDate: 'required' });
  });

  it('treats whitespace as empty', () => {
    expect(validateHomework({ title: '   ', description: ' \n ', dueDate: '2026-12-20' }, NOW))
      .toEqual({ title: 'required', description: 'required' });
  });

  it('refuses a date in the past but accepts today', () => {
    expect(validateHomework({ title: 'a', description: 'b', dueDate: '2026-12-16' }, NOW).dueDate).toBe('past');
    expect(validateHomework({ title: 'a', description: 'b', dueDate: '2026-12-17' }, NOW)).toEqual({});
  });

  it('limits the title length', () => {
    expect(validateHomework({ title: 'x'.repeat(MAX_TITLE + 1), description: 'b', dueDate: '2026-12-20' }, NOW).title).toBe('too-long');
  });
});

describe('who sees what', () => {
  it('trims what the teacher typed and records who set it', () => {
    const [hw] = base();
    expect(hw.title).toBe('Letters with ب');
    expect(hw.description).toBe('Write three words');
    expect(hw.createdBy).toBe(TEACHER.email);
    expect(hw.completions).toEqual([]);
  });

  it('shows homework for everyone, for one learner, for a group and for a class', () => {
    const list = [
      { id: 'a', assignedTo: 'all' },
      { id: 'b', assignedTo: 'SARA@example.com' },
      { id: 'c', assignedTo: 'class', assignedToGroup: ['sara@example.com'] },
      { id: 'd', assignedTo: 'class', classId: 'c9' },
      { id: 'e', assignedTo: 'omar@example.com' }
    ];
    expect(homeworkForStudent(list, SARA.email, ['c9']).map((h) => h.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(isAssignedTo(list[4], SARA.email)).toBe(false);
  });

  it('gives teachers only their own homework', () => {
    const list = [...base(), { id: 'x', createdBy: 'other@example.com' }];
    expect(homeworkForTeacher(list, 'MR.K@example.com')).toHaveLength(1);
  });

  it('sorts by due date, undated last', () => {
    const sorted = sortByDue([{ id: 1, dueDate: '2026-12-30' }, { id: 2 }, { id: 3, dueDate: '2026-12-18' }]);
    expect(sorted.map((h) => h.id)).toEqual([3, 1, 2]);
  });
});

describe('handing in and reviewing', () => {
  it('moves a learner from to do, to handed in, to reviewed', () => {
    let list = base();
    const id = list[0].id;
    expect(studentStatus(list[0], SARA.email)).toBe('todo');

    list = submitHomework(list, id, SARA, '  بيت، باب، بطة ', NOW);
    expect(studentStatus(list[0], SARA.email)).toBe('submitted');
    expect(submissionOf(list[0], SARA.email).answer).toBe('بيت، باب، بطة');

    list = reviewSubmission(list, id, SARA.email, { feedback: ' Lovely ', stars: 3 }, NOW);
    expect(studentStatus(list[0], SARA.email)).toBe('reviewed');
    expect(submissionOf(list[0], SARA.email)).toMatchObject({ feedback: 'Lovely', stars: 3 });
  });

  it('updates an answer in place instead of adding a second hand-in', () => {
    let list = base();
    const id = list[0].id;
    list = submitHomework(list, id, SARA, 'first', NOW);
    list = submitHomework(list, id, SARA, 'second', NOW);
    expect(list[0].completions).toHaveLength(1);
    expect(submissionOf(list[0], SARA.email).answer).toBe('second');
  });

  it('keeps reviewed work final', () => {
    let list = base();
    const id = list[0].id;
    list = submitHomework(list, id, SARA, 'first', NOW);
    list = reviewSubmission(list, id, SARA.email, { feedback: 'ok', stars: 2 }, NOW);
    list = submitHomework(list, id, SARA, 'changed', NOW);
    expect(submissionOf(list[0], SARA.email).answer).toBe('first');
  });

  it('clamps stars to 1–3', () => {
    const start = base();
    const id = start[0].id;
    let list = submitHomework(start, id, SARA, 'x', NOW);
    list = reviewSubmission(list, id, SARA.email, { stars: 9 }, NOW);
    expect(submissionOf(list[0], SARA.email).stars).toBe(3);
  });

  it('reads old "marked as done" completions as handed in', () => {
    const old = { id: 'o', assignedTo: 'all', completions: [{ studentEmail: 'sara@example.com', completedAt: '2026-01-01' }] };
    expect(studentStatus(old, SARA.email)).toBe('submitted');
  });

  it('deletes by id', () => {
    const list = base();
    expect(deleteHomework(list, list[0].id)).toEqual([]);
  });
});

describe('storage', () => {
  beforeEach(() => localStorage.clear());

  it('round-trips and survives junk', () => {
    expect(readHomework()).toEqual([]);
    writeHomework(base());
    expect(readHomework()).toHaveLength(1);
    localStorage.setItem('stellar_homework', '{"not":"a list"}');
    expect(readHomework()).toEqual([]);
    localStorage.setItem('stellar_homework', 'nope');
    expect(readHomework()).toEqual([]);
  });
});
