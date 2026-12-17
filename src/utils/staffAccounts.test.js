/**
 * A signed-in teacher or parent always gets their own dashboard record:
 * created on the fly when it is missing, and never another account's.
 */
import { ensureTeacherRecord, ensureParentRecord } from './staffAccounts';

const users = (map) => localStorage.setItem('stellar_users', JSON.stringify(map));

beforeEach(() => localStorage.clear());

describe('ensureTeacherRecord', () => {
  it('creates the record for a teacher who has none (used to be a dead end)', () => {
    users({ 't@x.com': { name: 'Huda', role: 'teacher' } });
    const data = ensureTeacherRecord('T@x.com');
    expect(data).toMatchObject({ email: 't@x.com', name: 'Huda' });
    expect(JSON.parse(localStorage.getItem('stellar_teacher_data')).email).toBe('t@x.com');
  });

  it('returns the existing record untouched', () => {
    users({ 't@x.com': { name: 'Huda', role: 'teacher' } });
    localStorage.setItem('stellar_teacher_data', JSON.stringify({ email: 't@x.com', name: 'Huda', classes: ['c1'], settings: { x: 1 } }));
    expect(ensureTeacherRecord('t@x.com')).toMatchObject({ classes: ['c1'], settings: { x: 1 } });
  });

  it("never hands one teacher another teacher's record", () => {
    users({ 'a@x.com': { name: 'A', role: 'teacher' }, 'b@x.com': { name: 'B', role: 'teacher' } });
    localStorage.setItem('stellar_teacher_data', JSON.stringify({ email: 'a@x.com', name: 'A', classes: ['c1'] }));
    localStorage.setItem('stellar_classes', JSON.stringify({ c1: { id: 'c1', teacherEmail: 'a@x.com', students: [] } }));
    const data = ensureTeacherRecord('b@x.com');
    expect(data).toMatchObject({ email: 'b@x.com', name: 'B', classes: [] });
    // A's classes are stored by teacher email, so they are still there for A
    expect(JSON.parse(localStorage.getItem('stellar_classes')).c1.teacherEmail).toBe('a@x.com');
  });

  it('gives nothing to an account that is not a teacher', () => {
    users({ 's@x.com': { name: 'S', role: 'student' } });
    localStorage.setItem('stellar_teacher_data', JSON.stringify({ email: 'a@x.com', name: 'A', classes: [] }));
    expect(ensureTeacherRecord('s@x.com')).toBeNull();
    expect(ensureTeacherRecord('ghost@x.com')).toBeNull();
  });
});

describe('ensureParentRecord', () => {
  it('creates the record for a parent who has none', () => {
    users({ 'p@x.com': { name: 'Mona', role: 'parent' } });
    const data = ensureParentRecord('p@x.com');
    expect(data).toMatchObject({ email: 'p@x.com', name: 'Mona', children: [] });
  });

  it("ignores the old shared key when it belongs to another parent", () => {
    users({ 'p@x.com': { name: 'Mona', role: 'parent' } });
    localStorage.setItem('stellar_parent_data', JSON.stringify({ email: 'other@x.com', children: [{ email: 'k@x.com' }] }));
    const data = ensureParentRecord('p@x.com');
    expect(data.email).toBe('p@x.com');
    expect(data.children).toEqual([]);
  });

  it('returns the existing record with its children', () => {
    users({ 'p@x.com': { name: 'Mona', role: 'parent' } });
    localStorage.setItem('stellar_parent_data_p@x.com', JSON.stringify({ email: 'p@x.com', children: [{ email: 'k@x.com' }] }));
    expect(ensureParentRecord('p@x.com').children).toHaveLength(1);
  });

  it('gives nothing to an account that is not a parent', () => {
    users({ 't@x.com': { name: 'T', role: 'teacher' } });
    expect(ensureParentRecord('t@x.com')).toBeNull();
    expect(ensureParentRecord('')).toBeNull();
  });
});
