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

export function getTournamentOrScrimFee(type = 'TOURNAMENT', slots = 25, game = '', isFreeEntry = false) {
  const numericSlots = Math.max(1, Number(slots) || 25);
  const isChess = String(game || '').toLowerCase().includes('chess');
  let rawFee = 10;
  if (isChess) {
    rawFee = Math.ceil(numericSlots / 5) * 10;
  } else {
    const extraFiveBlocks = Math.ceil(Math.max(0, numericSlots - 25) / 5);
    const isScrim = String(type || '').toUpperCase() === 'SCRIM';
    rawFee = isScrim ? 50 + extraFiveBlocks * 25 : 10 + extraFiveBlocks * 10;
  }
  const fee = isFreeEntry ? Math.round(rawFee * 0.5) : rawFee;
  return {
    fee,
    originalFee: rawFee,
    discountApplied: isFreeEntry ? '50% OFF (Free Entry)' : null,
    slots: numericSlots,
    isChess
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
