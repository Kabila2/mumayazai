/**
 * Export, delete and import must agree: a backup taken before "Delete all
 * data" has to bring everything back, and a file that is not a backup must
 * never touch the learner's data.
 */
import { exportUserData, importUserData, clearAllUserData, EXPORT_VERSION } from './dataExport';
import { collectUserData } from './storageRegistry';

const SARA = 'sara@example.com';

const seed = () => {
  localStorage.setItem('stellar_users', JSON.stringify({ [SARA]: { name: 'Sara', email: SARA, password: 'x', role: 'student' } }));
  localStorage.setItem('stellar_session', JSON.stringify({ email: SARA }));
  localStorage.setItem('stellar_user_stats', JSON.stringify({ [SARA]: { email: SARA, name: 'Sara', totalPoints: 240 } }));
  localStorage.setItem(`stellar_streak_${SARA}`, JSON.stringify({ currentStreak: 4 }));
  localStorage.setItem(`stellar_goal_celebrated_${SARA}`, 'Thu Dec 17 2026');
  localStorage.setItem(`stellar_learning_time_${SARA}`, JSON.stringify({ date: 'x', seconds: 60 }));
  localStorage.setItem('stellar_font', "'OpenDyslexic', sans-serif");
};

/** What exportUserData puts in the file, as a File the importer can read. */
const backupFile = (overrides = {}) => {
  const data = {
    exportDate: new Date().toISOString(),
    exportVersion: EXPORT_VERSION,
    profile: { email: SARA },
    storage: collectUserData(SARA),
    ...overrides
  };
  return new File([JSON.stringify(data)], 'backup.json', { type: 'application/json' });
};

beforeEach(() => {
  localStorage.clear();
  seed();
});

it('restores everything a delete removed', async () => {
  const file = backupFile();

  const cleared = clearAllUserData(SARA, { confirm: () => true });
  expect(cleared.success).toBe(true);
  expect(localStorage.getItem('stellar_user_stats')).toBeNull();
  expect(localStorage.getItem(`stellar_streak_${SARA}`)).toBeNull();
  // The new per-learner keys follow the learner's data out…
  expect(localStorage.getItem(`stellar_goal_celebrated_${SARA}`)).toBeNull();
  expect(localStorage.getItem(`stellar_learning_time_${SARA}`)).toBeNull();
  // …but the sign-in survives (the profile, name included, is wiped) so the
  // learner can sign straight back in and import.
  expect(JSON.parse(localStorage.getItem('stellar_users'))[SARA].password).toBe('x');

  await importUserData(file, SARA, { onForeignData: () => true });
  expect(JSON.parse(localStorage.getItem('stellar_user_stats'))[SARA].totalPoints).toBe(240);
  expect(JSON.parse(localStorage.getItem(`stellar_streak_${SARA}`)).currentStreak).toBe(4);
  expect(localStorage.getItem(`stellar_goal_celebrated_${SARA}`)).toBe('Thu Dec 17 2026');
  expect(localStorage.getItem('stellar_font')).toBe("'OpenDyslexic', sans-serif");
  expect(JSON.parse(localStorage.getItem('stellar_users'))[SARA].name).toBe('Sara');
});

it('does nothing when the delete is not confirmed', () => {
  const result = clearAllUserData(SARA, { confirm: () => false });
  expect(result.cancelled).toBe(true);
  expect(localStorage.getItem('stellar_user_stats')).not.toBeNull();
});

it('refuses a file that is not a backup and leaves the data alone', async () => {
  const file = new File([JSON.stringify({ hello: 'world' })], 'other.json');
  await expect(importUserData(file, SARA)).rejects.toThrow('Invalid data file format');
  expect(JSON.parse(localStorage.getItem('stellar_user_stats'))[SARA].totalPoints).toBe(240);
});

it('asks before importing someone else\'s backup, and stops if told no', async () => {
  const file = backupFile({ profile: { email: 'omar@example.com' } });
  const ask = jest.fn(() => false);
  await expect(importUserData(file, SARA, { onForeignData: ask })).rejects.toThrow('Import cancelled');
  expect(ask).toHaveBeenCalledWith('omar@example.com');
});

it('reports how many entries an export holds', () => {
  // jsdom has no download machinery; give it just enough to run.
  global.URL.createObjectURL = jest.fn(() => 'blob:x');
  global.URL.revokeObjectURL = jest.fn();
  const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  const result = exportUserData(SARA);
  expect(result.success).toBe(true);
  expect(result.entryCount).toBeGreaterThan(3);
  expect(click).toHaveBeenCalled();
  click.mockRestore();
});
