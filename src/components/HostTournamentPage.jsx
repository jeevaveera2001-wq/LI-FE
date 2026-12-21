import React, { useState } from 'react';

const GAME_OPTIONS = [
  'BGMI',
  'PUBG',
  'Call of Duty',
  'Valorant',
  'Free Fire',
  'Chess',
  'Other'
];

export default function HostTournamentPage({ currentUser, onNavigate }) {
  const [eventType, setEventType] = useState('TOURNAMENT');
  const [title, setTitle] = useState('');
  const [selectedGame, setSelectedGame] = useState('BGMI');
  const [customGame, setCustomGame] = useState('');
  const [prizeAmount, setPrizeAmount] = useState('');
  const [slotsQuantity, setSlotsQuantity] = useState('25');
  const [regStartDate, setRegStartDate] = useState('');
  const [regEndDate, setRegEndDate] = useState('');
  const [tourneyStartDate, setTourneyStartDate] = useState('');
  const [tourneyEndDate, setTourneyEndDate] = useState('');
  const [entryType, setEntryType] = useState('FREE');
  const [paidEntryAmount, setPaidEntryAmount] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const apiBase =
    import.meta.env.VITE_API_URL ||
    (typeof window !== 'undefined' && window.location.hostname === 'localhost'
      ? '/api'
      : 'https://li-be.onrender.com/api');

  const handleSlotsChange = (val) => {
    const num = Number(val);
    if (val === '') {
      setSlotsQuantity('');
      return;
    }
    if (num < 1) {
      setSlotsQuantity('1');
      return;
    }
    setSlotsQuantity(String(Math.floor(num)));
  };

  const isSuperAdmin = Boolean(
    currentUser && (
      ['superadmin', 'super_admin'].includes((currentUser.role || '').toLowerCase()) ||
      (currentUser.email || '').toLowerCase().trim() === 'superadmin@lt.in' ||
      currentUser.isSuperAdmin === true
    )
  );

  const getActiveBroadcastPlan = () => {
    try {
      const tierSaved = (localStorage.getItem('lt_user_broadcast_plan_tier') || '').toUpperCase();
      const passName = (
        currentUser?.broadcastPass ||
        localStorage.getItem('lt_user_broadcast_pass') ||
        ''
      ).toUpperCase();
      if (tierSaved === 'PRO_MAX' || passName.includes('MAX')) {
        return { tier: 'PRO_MAX', label: 'Pro Max', freeSlotsLimit: 50, discountPct: 100 };
      }
      if (tierSaved === 'PRO_PLUS' || passName.includes('PLUS')) {
        return { tier: 'PRO_PLUS', label: 'Pro Plus', freeSlotsLimit: 35, discountPct: 75 };
      }
      if (tierSaved === 'PRO' || passName.includes('PRO')) {
        return { tier: 'PRO', label: 'Pro', freeSlotsLimit: 25, discountPct: 50 };
      }
    } catch (e) {}
    return { tier: null, label: null, freeSlotsLimit: 25, discountPct: 0 };
  };

  const activePlan = getActiveBroadcastPlan();
  const computePlanAwareFee = (slotsCount, isChess, isScrim, isFreeEntry) => {
    if (isSuperAdmin) return 0;
    const baseLimit = activePlan.freeSlotsLimit || 25;
    const extraBlocks = Math.ceil(Math.max(0, slotsCount - baseLimit) / 5);
    let rawFee = isChess
      ? Math.ceil(slotsCount / 5) * 10
      : (isScrim ? 50 + extraBlocks * 25 : 10 + extraBlocks * 10);

    if (activePlan.tier === 'PRO_MAX') {
      // Pro Max: 100% free up to 50 slots; beyond 50 slots only extra slot blocks apply
      if (slotsCount <= 50) return 0;
      return isChess ? extraBlocks * 10 : extraBlocks * (isScrim ? 25 : 10);
    }
    if (activePlan.tier === 'PRO_PLUS') {
      // Pro Plus: 75% off + up to 35 slots free base
      rawFee = Math.round(rawFee * 0.25);
    } else if (activePlan.tier === 'PRO') {
      // Pro: 50% off + up to 25 slots free base
      rawFee = Math.round(rawFee * 0.5);
    } else if (isFreeEntry) {
      rawFee = Math.round(rawFee * 0.5);
    }
    return rawFee;
  };

  const numericSlotsPreview = Math.max(1, Number(slotsQuantity) || 25);
  const isScrimType = eventType === 'SCRIM';
  const isChessSelected = selectedGame === 'Chess' || (selectedGame === 'Other' && customGame.toLowerCase().includes('chess'));
  const isFreeEntrySelected = entryType === 'FREE';
  const calculatedHostingFee = computePlanAwareFee(numericSlotsPreview, isChessSelected, isScrimType, isFreeEntrySelected);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const finalGame = selectedGame === 'Other' ? customGame.trim() : selectedGame;
    const numericSlots = Math.max(1, Number(slotsQuantity) || 25);
    const isChessGame = finalGame.toLowerCase().includes('chess');
    const isFreeEntry = entryType === 'FREE';
    const hostingFee = computePlanAwareFee(numericSlots, isChessGame, eventType === 'SCRIM', isFreeEntry);

    if (!title.trim()) {
      setErrorMsg('Please enter a tournament title.');
      return;
    }
    if (!finalGame) {
      setErrorMsg('Please select or enter a game name.');
      return;
    }
    if (!prizeAmount.trim()) {
      setErrorMsg('Please enter the prize amount.');
      return;
    }
    if (!isFreeEntry && (!paidEntryAmount.trim() || Number(paidEntryAmount) <= 0)) {
      setErrorMsg('Please enter a valid participant entry fee amount (₹).');
      return;
    }
    if (!coverImage.trim()) {
      setErrorMsg('Please provide a mandatory cover image URL or upload a poster image.');
      return;
    }
    if (!whatsapp.trim()) {
      setErrorMsg('Please provide a mandatory WhatsApp community link.');
      return;
    }
    if (!regStartDate || !regEndDate || !tourneyStartDate || !tourneyEndDate) {
      setErrorMsg('Please provide Registration Start/End and Tournament Start/End Date & Time.');
      return;
    }

    setSubmitting(true);
    try {
      const finalizeSubmission = async (paymentRef = 'RAZORPAY_VERIFIED') => {
        const requestItem = {
          id: `host_req_${Date.now()}`,
          title: title.trim(),
          game: finalGame,
          prizePool: prizeAmount.trim().startsWith('₹') ? prizeAmount.trim() : `₹ ${prizeAmount.trim()}`,
          slots: `${numericSlots} Slots`,
          maxSlots: numericSlots,
          format: isChessGame ? 'Solo vs Solo' : 'Squad',
          registrationStart: regStartDate,
          registrationEnd: regEndDate,
          tournamentStart: tourneyStartDate,
          tournamentEnd: tourneyEndDate,
          schedule: `${tourneyStartDate} to ${tourneyEndDate}`,
          timing: tourneyStartDate,
          entryFee: isFreeEntry ? 'FREE ENTRY' : `₹ ${paidEntryAmount.trim()}`,
          image: coverImage.trim(),
          coverImage: coverImage.trim(),
          whatsapp: whatsapp.trim(),
          whatsappCommunityLink: whatsapp.trim(),
          youtubeUrl: youtubeUrl.trim(),
          instagramUrl: instagramUrl.trim(),
          organizer: currentUser?.name || currentUser?.username || 'Community Organizer',
          email: currentUser?.email || '',
          hostingFee,
          paymentRef,
          status: 'PENDING_ADMIN_REVIEW',
          type: eventType,
          createdAt: new Date().toISOString()
        };

        const existing = JSON.parse(localStorage.getItem('lt_admin_hosting_requests') || '[]');
        localStorage.setItem('lt_admin_hosting_requests', JSON.stringify([requestItem, ...(Array.isArray(existing) ? existing : [])]));
        window.dispatchEvent(new CustomEvent('lt_hosting_requested', { detail: requestItem }));

        await fetch(`${apiBase}/ai-fetch/notify-email`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'TOURNAMENT_HOSTING_REQUEST',
            subject: `[LT.IN Host Request] ${requestItem.title} (${requestItem.game})`,
            userEmail: requestItem.email || 'organizer@livetournaments.in',
            userName: requestItem.organizer,
            details: requestItem
          })
        }).catch(() => {});

        setSubmitted(true);
        setSubmitting(false);
      };

      if (!isSuperAdmin && hostingFee > 0 && typeof window !== 'undefined' && window.Razorpay) {
        try {
          const orderResp = await fetch(`${apiBase}/payments/create-order`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ amount: hostingFee, currency: 'INR', receipt: `host_${Date.now()}` })
          });
          const orderData = await orderResp.json();
          if (orderData?.order?.id) {
            const rzp = new window.Razorpay({
              key: orderData.keyId || 'rzp_live_Sd7Q5i3m3mY5oX',
              amount: orderData.order.amount,
              currency: 'INR',
              name: 'LiveTournaments.in',
              description: `${eventType === 'SCRIM' ? 'Scrim' : 'Tournament'} Hosting (${numericSlots} Slots)`,
              order_id: orderData.order.id,
              handler: async (resp) => {
                await finalizeSubmission(resp.razorpay_payment_id || orderData.order.id);
              },
              modal: {
                ondismiss: () => setSubmitting(false)
              },
              prefill: {
                name: currentUser?.name || '',
                email: currentUser?.email || ''
              },
              theme: { color: '#C5A059' }
            });
            rzp.open();
            return;
          }
        } catch (payErr) {
          console.warn('Razorpay order fallback:', payErr.message);
        }
      }

      await finalizeSubmission(`HOST_${Date.now()}`);
    } catch (err) {
      setErrorMsg('Could not submit tournament request. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <section className="min-h-screen bg-[#F9FAFB] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto">
        <button
          type="button"
          onClick={() => onNavigate?.('home')}
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gray-600 hover:text-gold-primary mb-5 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[16px]">arrow_back</span>
          <span>Back to Home</span>
        </button>

        <div className="bg-white rounded-3xl border border-gray-200 shadow-xl p-6 sm:p-8">
          <div className="mb-6 pb-4 border-b border-gray-100">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold uppercase tracking-wider mb-2">
              ₹10 for up to 25 Slots • +₹10 per 5 Extra Slots
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
              Host a Tournament
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Submit your official tournament details below. All tournaments go to Admin Review before publishing. Up to 25 slots is ₹10, and every 5 extra slots adds ₹10.
            </p>
          </div>

          {submitted ? (
            <div className="text-center py-8 space-y-4">
              <div className="size-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <span className="material-symbols-outlined text-[32px]">check_circle</span>
              </div>
              <h2 className="text-xl font-bold text-gray-900">Tournament Submitted for Admin Review!</h2>
              <p className="text-sm text-gray-600 max-w-md mx-auto">
                Your tournament <strong>{title}</strong> ({selectedGame === 'Other' ? customGame : selectedGame}) with <strong>{slotsQuantity} slots</strong> has been sent to the Admin Queue and notification email dispatched.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false);
                    setTitle('');
                    setPrizeAmount('');
                    setSlotsQuantity('25');
                  }}
                  className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold cursor-pointer"
                >
                  Host Another Tournament
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate?.('tournaments')}
                  className="px-5 py-2.5 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-bold cursor-pointer"
                >
                  View Tournaments
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  Hosting Type *
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEventType('TOURNAMENT')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border cursor-pointer transition-all ${
                      eventType === 'TOURNAMENT'
                        ? 'bg-gray-900 text-white border-gray-900'
                        : 'bg-white text-gray-700 border-gray-300'
                    }`}
                  >
                    Tournament (₹10 / 25 slots, +₹10 per 5 extra)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEventType('SCRIM')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border cursor-pointer transition-all ${
                      eventType === 'SCRIM'
                        ? 'bg-gray-900 text-white border-gray-900'
                        : 'bg-white text-gray-700 border-gray-300'
                    }`}
                  >
                    Scrims (₹50 / 25 slots, +₹25 per 5 extra)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  Participant Entry Fee * <span className="text-emerald-700 font-extrabold">(Free Entry = 50% OFF Hosting Fee)</span>
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEntryType('FREE')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border cursor-pointer transition-all ${
                      entryType === 'FREE'
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-gray-700 border-gray-300'
                    }`}
                  >
                    Free Entry (50% OFF Fee)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryType('PAID')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border cursor-pointer transition-all ${
                      entryType === 'PAID'
                        ? 'bg-gray-900 text-white border-gray-900'
                        : 'bg-white text-gray-700 border-gray-300'
                    }`}
                  >
                    Paid Entry (Custom ₹)
                  </button>
                </div>

                {entryType === 'FREE' ? (
                  <p className="mt-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5">
                    50% OFF Applied! Hosting fee reduced from ₹{baseHostingFeePreview} to ₹{calculatedHostingFee} for this {isScrimType ? 'scrim' : 'tournament'}.
                  </p>
                ) : (
                  <div className="mt-2">
                    <input
                      type="number"
                      min={1}
                      required
                      value={paidEntryAmount}
                      onChange={(e) => setPaidEntryAmount(e.target.value)}
                      placeholder="Enter participant entry fee in ₹ (e.g. 50)"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-amber-500"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  Tournament Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. India BGMI Pro Scrims Cup"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Select Game *
                  </label>
                  <select
                    value={selectedGame}
                    onChange={(e) => setSelectedGame(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm bg-white focus:outline-none focus:border-amber-500"
                  >
                    {GAME_OPTIONS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>

                {selectedGame === 'Other' ? (
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Other Game Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={customGame}
                      onChange={(e) => setCustomGame(e.target.value)}
                      placeholder="Enter custom game name"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-amber-500"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Prize Amount (₹) *
                    </label>
                    <input
                      type="text"
                      required
                      value={prizeAmount}
                      onChange={(e) => setPrizeAmount(e.target.value)}
                      placeholder="e.g. 5000"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-amber-500"
                    />
                  </div>
                )}
              </div>

              {selectedGame === 'Other' && (
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Prize Amount (₹) *
                  </label>
                  <input
                    type="text"
                    required
                    value={prizeAmount}
                    onChange={(e) => setPrizeAmount(e.target.value)}
                    placeholder="e.g. 5000"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Slots Quantity *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={isChessSelected ? 100000 : 250}
                    value={slotsQuantity}
                    onChange={(e) => handleSlotsChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-amber-500"
                  />
                  <span className="text-[10px] text-amber-700 font-semibold mt-1 block">
                    {isSuperAdmin
                      ? 'Super Admin: ₹0 Free Hosting'
                      : activePlan.tier
                      ? `${activePlan.label} Plan Active: ${activePlan.discountPct}% OFF • Up to ${activePlan.freeSlotsLimit} slots free (Current Fee: ₹${calculatedHostingFee})`
                      : isChessSelected
                      ? `Chess: ₹10 for every 5 slots (Current Fee: ₹${calculatedHostingFee})`
                      : isScrimType
                      ? `Scrims: Up to 25 slots ₹50 • +₹25 per 5 extra slots (Current Fee: ₹${calculatedHostingFee})`
                      : `Tournament: Up to 25 slots ₹10 • +₹10 per 5 extra slots (Current Fee: ₹${calculatedHostingFee})`}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Registration Start Date &amp; Time *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={regStartDate}
                    onChange={(e) => setRegStartDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Registration End Date &amp; Time *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={regEndDate}
                    onChange={(e) => setRegEndDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Tournament Start Date &amp; Time *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={tourneyStartDate}
                    onChange={(e) => setTourneyStartDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  Tournament End Date &amp; Time *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={tourneyEndDate}
                  onChange={(e) => setTourneyEndDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  Cover Image (Mandatory) *
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    required
                    value={coverImage}
                    onChange={(e) => setCoverImage(e.target.value)}
                    placeholder="Paste cover image URL or upload below"
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-amber-500"
                  />
                  <label className="px-3.5 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold cursor-pointer text-center shrink-0">
                    Upload Image
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => setCoverImage(String(reader.result || ''));
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                </div>
                {coverImage && (
                  <img
                    src={coverImage}
                    alt="Cover Preview"
                    className="mt-2 h-32 w-full object-cover rounded-xl border border-gray-200"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  WhatsApp Community Link (Mandatory) *
                </label>
                <input
                  type="url"
                  required
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="https://chat.whatsapp.com/..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    YouTube Channel Link (Optional)
                  </label>
                  <input
                    type="url"
                    value={youtubeUrl}
                    onChange={(e) => setYoutubeUrl(e.target.value)}
                    placeholder="https://youtube.com/@..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Instagram Channel Link (Optional)
                  </label>
                  <input
                    type="url"
                    value={instagramUrl}
                    onChange={(e) => setInstagramUrl(e.target.value)}
                    placeholder="https://instagram.com/..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="pt-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 rounded-xl bg-gray-900 hover:bg-black text-white font-extrabold text-sm tracking-wide shadow-md transition-all cursor-pointer disabled:opacity-50"
                >
                  {submitting
                    ? 'Submitting...'
                    : isSuperAdmin
                    ? 'Publish Tournament (₹0 Super Admin Free)'
                    : `Submit Tournament (₹${calculatedHostingFee} Fee • Admin Review)`}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
