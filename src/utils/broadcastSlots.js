import { validateLiveStreamUrl, getYouTubeEmbedUrl } from './urlValidator';
import { saveCloudCardSlot } from '../services/cloudSync';
import { emitRealtimeEvent } from './realtimeSync';

export const DEFAULT_CARD_SLOTS = [
  {
    slot: 1,
    id: 'slot_1',
    url: 'https://www.youtube.com/watch?v=nfw6YJY7bv8',
    title: 'BMPS 2026 Grand Finals Highlights (India)',
    organizer: 'KRAFTON INDIA ESPORTS',
    email: 'admin@livetournaments.in',
    clan: 'INDIA',
    game: 'BATTLEGROUNDS MOBILE INDIA',
    tournamentType: 'Indian Best Match Play',
    status: 'LIVE',
    isUnavailable: false,
    isDefault: false
  },
  {
    slot: 2,
    id: 'slot_2',
    url: 'https://www.youtube.com/watch?v=A7Rway1Kcug',
    title: '2026 PMGC Grand Finals | Day 3 (Global)',
    organizer: 'PUBG MOBILE Esports',
    email: 'media@livetournaments.in',
    clan: 'GLOBAL',
    game: 'PUBG MOBILE',
    tournamentType: 'Global Championship Replay',
    status: 'LIVE',
    isUnavailable: false,
    isDefault: false
  },
  {
    slot: 3,
    id: 'slot_3',
    url: 'https://www.youtube.com/watch?v=QXcHYl9H5Qo',
    title: 'FFWS Global Finals 2026 — Grand Finals (India)',
    organizer: 'Free Fire India Official',
    email: 'casters@livetournaments.in',
    clan: 'INDIA',
    game: 'FREE FIRE MAX',
    tournamentType: 'Indian Best Match Play',
    status: 'LIVE',
    isUnavailable: false,
    isDefault: false
  },
  {
    slot: 4,
    id: 'slot_4',
    url: 'https://www.youtube.com/watch?v=PvkmShQ31kk',
    title: 'PMGC 2026 Grand Finals — Indian Watchparty & Plays',
    organizer: 'Snax Gaming / LiveTournaments.in',
    email: 'livetournaments.in@gmail.com',
    clan: 'LT.IN',
    game: 'BGMI / PUBG',
    tournamentType: 'Featured Indian Creator Play',
    status: 'LIVE',
    isUnavailable: false,
    isDefault: false
  }
];

export function getCardSlotsFromStorage() {
  const slots = [
    { ...DEFAULT_CARD_SLOTS[0] },
    { ...DEFAULT_CARD_SLOTS[1] },
    { ...DEFAULT_CARD_SLOTS[2] },
    { ...DEFAULT_CARD_SLOTS[3] }
  ];

  try {
    const raw = localStorage.getItem('lt_approved_broadcasts');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        parsed.forEach((item, idx) => {
          if (!item) return;
          const targetSlot = (typeof item.slot === 'number' && item.slot >= 1 && item.slot <= 4)
            ? item.slot
            : (idx + 1 <= 4 ? idx + 1 : 1);

          const hasValidUrl = item.url && item.url.trim() !== '' && !item.isUnavailable;
          if (!hasValidUrl) return;

          slots[targetSlot - 1] = {
            ...item,
            slot: targetSlot,
            isUnavailable: false,
            isDefault: false
          };
        });
        return slots;
      }
    }

    const singleRaw = localStorage.getItem('lt_approved_live_stream');
    if (singleRaw) {
      const single = JSON.parse(singleRaw);
      if (single && single.url && single.url.trim()) {
        slots[0] = {
          ...single,
          slot: 1,
          isUnavailable: false,
          isDefault: false
        };
      }
    }
  } catch (e) {
    console.warn('[BroadcastSlots] Storage read warning:', e);
  }

  return slots;
}

export function saveCardSlot(slotNumber, streamData) {
  if (slotNumber < 1 || slotNumber > 4) return;
  const currentSlots = getCardSlotsFromStorage();

  const rawUrl = streamData.url || streamData.streamUrl || streamData.channelLink || '';
  const val = validateLiveStreamUrl(rawUrl);
  const validUrl = val.isValid ? val.normalizedUrl : rawUrl;
  const validEmail = (streamData.email || streamData.userEmail || '').trim() || 'streamer@livetournaments.in';

  const updatedSlotObj = {
    slot: slotNumber,
    id: streamData.id || `bcast_slot_${slotNumber}_${Date.now()}`,
    url: validUrl,
    email: validEmail,
    title: streamData.title || `Live Stream - Slot ${slotNumber}`,
    organizer: streamData.organizer || streamData.creator || streamData.organizerName || 'Verified Host',
    clan: streamData.clan || streamData.organizerClan || 'OFFICIAL',
    game: streamData.game || 'BATTLEGROUNDS MOBILE INDIA',
    tournamentType: streamData.tournamentType || 'Official Live Match Broadcast',
    status: 'LIVE ON AIR',
    isUnavailable: false,
    isDefault: false,
    updatedAt: new Date().toISOString()
  };

  currentSlots[slotNumber - 1] = updatedSlotObj;

  try {
    localStorage.setItem('lt_approved_broadcasts', JSON.stringify(currentSlots));
    if (slotNumber === 1 || !localStorage.getItem('lt_approved_live_stream')) {
      localStorage.setItem('lt_approved_live_stream', JSON.stringify(updatedSlotObj));
      localStorage.setItem('lt_user_live_stream_url', validUrl);
    }
    window.dispatchEvent(new Event('lt_stream_updated'));
    window.dispatchEvent(new Event('lt_broadcast_approved'));
    window.dispatchEvent(new Event('storage'));
    emitRealtimeEvent('STREAM_SLOT_UPDATED', { slotNumber, slotData: updatedSlotObj });
    saveCloudCardSlot(slotNumber, updatedSlotObj).catch(() => {});
  } catch (e) {
    console.warn('[BroadcastSlots] Storage save warning:', e);
  }

  return currentSlots;
}

export function resetCardSlot(slotNumber) {
  if (slotNumber < 1 || slotNumber > 4) return;
  const currentSlots = getCardSlotsFromStorage();
  currentSlots[slotNumber - 1] = { ...DEFAULT_CARD_SLOTS[slotNumber - 1] };

  try {
    localStorage.setItem('lt_approved_broadcasts', JSON.stringify(currentSlots));
    const activeCustom = currentSlots.find(s => !s.isDefault && !s.isUnavailable && s.url);
    if (activeCustom) {
      localStorage.setItem('lt_approved_live_stream', JSON.stringify(activeCustom));
      localStorage.setItem('lt_user_live_stream_url', activeCustom.url);
    } else {
      localStorage.removeItem('lt_approved_live_stream');
    }
    const resetObj = {
      ...DEFAULT_CARD_SLOTS[slotNumber - 1],
      updatedAt: new Date().toISOString()
    };
    window.dispatchEvent(new Event('lt_stream_updated'));
    window.dispatchEvent(new Event('lt_broadcast_approved'));
    window.dispatchEvent(new Event('storage'));
    emitRealtimeEvent('STREAM_SLOT_UPDATED', { slotNumber, slotData: resetObj });
    saveCloudCardSlot(slotNumber, resetObj).catch(() => {});
  } catch (e) {
    console.warn('[BroadcastSlots] Reset warning:', e);
  }

  return currentSlots;
}
