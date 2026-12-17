import { endChildSession, getChildStatistics } from './parentTrackingUtils';

const localKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

describe('parentTrackingUtils date keys', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('files a finished session under the local calendar day', () => {
    localStorage.setItem(
      'child_session_omar@example.com',
      JSON.stringify({ startTime: new Date(Date.now() - 10 * 60 * 1000).toISOString(), messagesCount: 4 })
    );

    const result = endChildSession('Omar@example.com');
    expect(result.success).toBe(true);

    const history = JSON.parse(localStorage.getItem('stellar_child_activity'));
    expect(Object.keys(history['omar@example.com'])).toEqual([localKey(new Date())]);
  });

  it('counts sessions stored under local day keys in the statistics', () => {
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    localStorage.setItem('stellar_child_activity', JSON.stringify({
      'omar@example.com': {
        [localKey(today)]: [{ duration: 12, messagesCount: 5 }],
        [localKey(yesterday)]: [{ duration: 8, messagesCount: 3 }]
      }
    }));

    const stats = getChildStatistics('omar@example.com', 6);
    expect(stats.totalSessions).toBe(2);
    expect(stats.totalTimeSpent).toBe(20);
    expect(stats.totalMessages).toBe(8);
    // "Last 7 days" means 7 entries: today and the six before it.
    expect(stats.dailyActivity).toHaveLength(7);
    expect(stats.dailyActivity[6].date).toBe(localKey(today));
  });
});
