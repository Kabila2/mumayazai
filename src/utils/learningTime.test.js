/**
 * Minutes on the learning screens, per learner per day. Feeds the "Study
 * time" daily task, which had nothing measuring it.
 */
import { addLearningSeconds, getLearningMinutesToday } from './learningTime';

const ALI = 'Ali@X.com';

beforeEach(() => localStorage.clear());

it('adds up seconds into whole minutes', () => {
  addLearningSeconds(ALI, 45);
  expect(getLearningMinutesToday(ALI)).toBe(0);
  addLearningSeconds(ALI, 30);
  expect(getLearningMinutesToday(ALI)).toBe(1);
});

it('is per learner and ignores email case', () => {
  addLearningSeconds(ALI, 600);
  expect(getLearningMinutesToday('ali@x.com')).toBe(10);
  expect(getLearningMinutesToday('sara@x.com')).toBe(0);
});

it('starts again on a new day', () => {
  localStorage.setItem('stellar_learning_time_ali@x.com', JSON.stringify({ date: 'Mon Jan 01 2001', seconds: 9000 }));
  expect(getLearningMinutesToday(ALI)).toBe(0);
  addLearningSeconds(ALI, 120);
  expect(getLearningMinutesToday(ALI)).toBe(2);
});

it('ignores a missing learner and non-positive time', () => {
  expect(addLearningSeconds(null, 60)).toBe(0);
  expect(addLearningSeconds(ALI, -5)).toBe(0);
  expect(getLearningMinutesToday(null)).toBe(0);
});
