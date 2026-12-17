/**
 * A teacher can rename a class (or change its subject / grade) without
 * deleting it and losing everyone's points.
 */
import { updateClassDetails } from './classDetails';

const seed = () => {
  localStorage.setItem('stellar_classes', JSON.stringify({
    c1: { id: 'c1', name: 'Arabic beginers', subject: 'Arabic', gradeLevel: '3', teacherEmail: 't@x.com', students: [{ email: 's@x.com', totalPoints: 12 }] }
  }));
  localStorage.setItem('stellar_student_enrollments', JSON.stringify({
    's@x.com': [{ classId: 'c1', className: 'Arabic beginers', subject: 'Arabic' }, { classId: 'c9', className: 'Other' }]
  }));
};

beforeEach(() => { localStorage.clear(); seed(); });

it('renames the class and keeps its students and points', () => {
  const result = updateClassDetails('c1', 'T@x.com', { name: ' Arabic beginners ', subject: 'Arabic', gradeLevel: '4' });
  expect(result.success).toBe(true);
  const cls = JSON.parse(localStorage.getItem('stellar_classes')).c1;
  expect(cls.name).toBe('Arabic beginners');
  expect(cls.gradeLevel).toBe('4');
  expect(cls.students[0].totalPoints).toBe(12);
});

it('updates the copy of the name in each enrolment, and only for this class', () => {
  updateClassDetails('c1', 't@x.com', { name: 'Readers' });
  const list = JSON.parse(localStorage.getItem('stellar_student_enrollments'))['s@x.com'];
  expect(list[0].className).toBe('Readers');
  expect(list[1].className).toBe('Other');
});

it('refuses another teacher, a missing class and an empty name', () => {
  expect(updateClassDetails('c1', 'other@x.com', { name: 'X' }).success).toBe(false);
  expect(updateClassDetails('nope', 't@x.com', { name: 'X' }).success).toBe(false);
  expect(updateClassDetails('c1', 't@x.com', { name: '   ' })).toMatchObject({ success: false, error: 'Class name is required' });
  expect(JSON.parse(localStorage.getItem('stellar_classes')).c1.name).toBe('Arabic beginers');
});
