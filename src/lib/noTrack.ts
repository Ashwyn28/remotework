/**
 * A per-browser switch that turns analytics off completely, so the site owner's own visits are
 * never counted (not even cookieless). Visit any page with `?notrack=1` once per browser to turn it
 * off, and `?notrack=0` to turn it back on.
 */
export const NO_TRACK_KEY = 'analytics.off';

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function isTrackingOff(url: URL, storage: Store): boolean {
	const choice = url.searchParams.get('notrack');
	if (choice === '1') storage.setItem(NO_TRACK_KEY, '1');
	else if (choice === '0') storage.removeItem(NO_TRACK_KEY);
	return storage.getItem(NO_TRACK_KEY) === '1';
}
