/**
 * Fixed tournament & scrim creation pricing utility.
 * - Every tournament creation: ₹10 flat
 * - Every scrim creation: ₹50 flat
 */

export function getIstDateKey(dateInput = new Date()) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); // YYYY-MM-DD
}

export function getTournamentOrScrimFee(type = 'TOURNAMENT', slots = 25, game = '') {
  const numericSlots = Math.max(1, Number(slots) || 25);
  const isChess = String(game || '').toLowerCase().includes('chess');
  if (isChess) {
    const chessBlocks = Math.ceil(numericSlots / 5);
    return {
      fee: chessBlocks * 10,
      baseFee: 10,
      extraPerFiveSlots: 10,
      slots: numericSlots,
      isChess: true
    };
  }
  const extraFiveBlocks = Math.ceil(Math.max(0, numericSlots - 25) / 5);
  const isScrim = String(type || '').toUpperCase() === 'SCRIM';
  if (isScrim) {
    return {
      fee: 50 + extraFiveBlocks * 25,
      baseFee: 50,
      extraPerFiveSlots: 25,
      slots: numericSlots
    };
  }
  return {
    fee: 10 + extraFiveBlocks * 10,
    baseFee: 10,
    extraPerFiveSlots: 10,
    slots: numericSlots
  };
}

export function getDailyTournamentFee(userEmail = '', hostedList = null, slots = 25, type = 'TOURNAMENT') {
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

  return {
    fee: 10,
    scrimFee: 50,
    createdTodayCount,
    isFirstToday: false,
    todayKey,
    resetTime: 'Fixed Pricing'
  };
}
