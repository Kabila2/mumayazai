// src/utils/classDetails.js - Rename a class or change its subject / grade.
//
// teacherUtils creates and deletes classes but had no way to edit one, so a
// typo in a class name could only be fixed by deleting the class (and losing
// every student's points). This writes the same stores teacherUtils reads:
// the class itself, and the class name copied into each student's enrolment.

const CLASSES_KEY = 'stellar_classes';
const STUDENT_ENROLLMENTS_KEY = 'stellar_student_enrollments';

const readJSON = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    return fallback;
  }
};

/**
 * @param {string} classId
 * @param {string} teacherEmail  only the class's own teacher may edit it
 * @param {{ name: string, subject: string, gradeLevel: string }} details
 * @returns {{ success: boolean, error?: string, class?: object }}
 */
export const updateClassDetails = (classId, teacherEmail, details = {}) => {
  try {
    const classes = readJSON(CLASSES_KEY, {});
    const list = Array.isArray(classes) ? null : classes;
    const cls = list?.[classId];
    if (!cls) return { success: false, error: 'Class not found' };
    if ((cls.teacherEmail || '').toLowerCase() !== (teacherEmail || '').toLowerCase()) {
      return { success: false, error: "You don't have permission to edit this class" };
    }

    const name = (details.name ?? cls.name ?? '').trim();
    const subject = (details.subject ?? cls.subject ?? '').trim();
    const gradeLevel = (details.gradeLevel ?? cls.gradeLevel ?? '').toString().trim();
    if (!name) return { success: false, error: 'Class name is required' };

    const updated = { ...cls, name, subject, gradeLevel, updatedAt: new Date().toISOString() };
    list[classId] = updated;
    localStorage.setItem(CLASSES_KEY, JSON.stringify(list));

    // Keep the copy of the name in each student's enrolment record in step
    const enrollments = readJSON(STUDENT_ENROLLMENTS_KEY, {});
    let touched = false;
    Object.keys(enrollments).forEach((email) => {
      if (!Array.isArray(enrollments[email])) return;
      enrollments[email] = enrollments[email].map((e) => {
        if (e && e.classId === classId) {
          touched = true;
          return { ...e, className: name, subject };
        }
        return e;
      });
    });
    if (touched) localStorage.setItem(STUDENT_ENROLLMENTS_KEY, JSON.stringify(enrollments));

    return { success: true, class: updated };
  } catch (error) {
    console.error('Error updating class:', error);
    return { success: false, error: error.message };
  }
};

export default updateClassDetails;
