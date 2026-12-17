// src/utils/staffAccounts.js - Make sure a signed-in teacher or parent has
// their own dashboard record, and never someone else's.
//
// Sign-up creates the record (initializeTeacherAccount / initializeParentAccount),
// but an account can lack one: an older account, a partial data import, or
// site data cleared except the users list. The dashboards used to show
// "account not found" with only a sign-out button. And the teacher record is
// one shared key, so on a shared device it could belong to another teacher.
//
// These helpers return the signed-in user's record, creating it the same way
// sign-up does when the user exists with that role, or null when they do not.

import { getTeacherData, initializeTeacherAccount } from './teacherUtils';
import { getParentData, initializeParentAccount } from './parentTrackingUtils';

const findUser = (email) => {
  try {
    const users = JSON.parse(localStorage.getItem('stellar_users') || '{}');
    return users[email] || null;
  } catch (error) {
    return null;
  }
};

const nameFor = (user, email) => user.name || email.split('@')[0];

/** The signed-in teacher's record, set up on the fly if it is missing. */
export const ensureTeacherRecord = (sessionEmail) => {
  const email = (sessionEmail || '').toLowerCase();
  const data = getTeacherData();
  if (!email) return data;
  if (data && (data.email || '').toLowerCase() === email) return data;

  const user = findUser(email);
  if (!user || user.role !== 'teacher') return null; // never another teacher's record
  // Classes are stored per teacher email, so the other teacher's classes stay
  const result = initializeTeacherAccount(email, nameFor(user, email));
  return result.success ? getTeacherData() : null;
};

/** The signed-in parent's record, set up on the fly if it is missing. */
export const ensureParentRecord = (sessionEmail) => {
  const email = (sessionEmail || '').toLowerCase();
  if (!email) return null;
  // getParentData falls back to an old shared key that may be another parent's
  const data = getParentData(email);
  if (data && (data.email || '').toLowerCase() === email) return data;

  const user = findUser(email);
  if (!user || user.role !== 'parent') return null;
  const result = initializeParentAccount(email, nameFor(user, email));
  return result.success ? getParentData(email) : null;
};

const staffAccounts = { ensureTeacherRecord, ensureParentRecord };
export default staffAccounts;
