// Daily psychology tips: remembered per device (turned off / last shown day).
const OFF = 'ledgr:tips-off';
const SEEN = 'ledgr:tip-seen';
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* remembered only for this visit */ } };
export const tipsOff = () => get(OFF) === '1';
export const setTipsOff = (off) => { set(OFF, off ? '1' : null); window.dispatchEvent(new Event('ledgr:tips-pref')); };
export const tipSeenToday = (dateId) => get(SEEN) === dateId;
export const markTipSeen = (dateId) => set(SEEN, dateId);
