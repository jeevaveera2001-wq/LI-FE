/**
 * Daily dynamic tournament creation pricing utility.
 * - Resets every day at 12:00 AM IST (Asia/Kolkata).
 * - 1st tournament of the day: ₹1
 * - 2nd and subsequent tournaments of the day: ₹10 each
 */

export function getIstDateKey(dateInput = new Date()) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); // YYYY-MM-DD
}

export function getDailyTournamentFee(userEmail = '', hostedList = null) {
  const todayKey = getIstDateKey(new Date());
  const cleanEmail = (userEmail || '').trim().toLowerCase();

  let items = Array.isArray(hostedList) ? hostedList : [];
  if (!Array.isArray(hostedList) && typeof window !== 'undefined') {
    try {
      const userHosted = JSON.parse(localStorage.getItem('lt_user_hosted_tourneys') || '[]');
      const adminHosted = JSON.parse(localStorage.getItem('lt_admin_hosting_requests') || '[]');
      const merged = [...(Array.isArray(userHosted) ? userHosted : []), ...(Array.isArray(adminHosted) ? adminHosted : [])];
      const seen = new Set();
      items = merged.filter((item) => {
        if (!item || !item.id || seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      });
    } catch (e) {
      items = [];
    }
  }

  const createdTodayCount = items.filter((item) => {
    if (!item || !item.createdAt) return false;
    if (getIstDateKey(item.createdAt) !== todayKey) return false;
    if (!cleanEmail) return true;
    const itemEmail = (item.email || item.hostEmail || '').trim().toLowerCase();
    return itemEmail === cleanEmail;
  }).length;

  const isFirstToday = createdTodayCount === 0;
  return {
    fee: isFirstToday ? 1 : 10,
    createdTodayCount,
    isFirstToday,
    todayKey,
    resetTime: '12:00 AM IST'
  };
}
