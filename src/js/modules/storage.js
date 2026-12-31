const RECORDS_KEY = 'unstellion-records-v2';
const DEFAULT_RECORDS = { best: 0, dives: 0, lastDate: null, daily: {} };

function safeRecord(savedRecords) {
  if (!savedRecords || typeof savedRecords !== 'object' || Array.isArray(savedRecords)) {
    return { ...DEFAULT_RECORDS };
  }

  return {
    ...DEFAULT_RECORDS,
    best: Number.isFinite(Number(savedRecords.best)) ? Number(savedRecords.best) : 0,
    dives: Number.isFinite(Number(savedRecords.dives)) ? Number(savedRecords.dives) : 0,
    lastDate: typeof savedRecords.lastDate === 'string' ? savedRecords.lastDate : null,
    daily: savedRecords.daily && typeof savedRecords.daily === 'object'
      ? savedRecords.daily
      : {}
  };
}

export const store = {
  get() {
    try {
      const currentRecords = localStorage.getItem(RECORDS_KEY);
      if (currentRecords !== null) return safeRecord(JSON.parse(currentRecords));

      //ignore existing local records without discarding progress.
      const prototypeRecords = localStorage.getItem('unstellion-prototype-records-v1');
      if (prototypeRecords !== null) {
        const migrated = safeRecord(JSON.parse(prototypeRecords));
        localStorage.setItem(RECORDS_KEY, JSON.stringify(migrated));
        return migrated;
      }

      return { ...DEFAULT_RECORDS };
    } catch {
      return { ...DEFAULT_RECORDS };
    }
  },
  set(value) {
    try {
      localStorage.setItem(RECORDS_KEY, JSON.stringify(safeRecord(value)));
    } catch (error) {
      console.warn('Unable to save Unstellion records:', error);
    }
  },
  clear() {
    try {
      localStorage.removeItem(RECORDS_KEY);
    } catch {
      
    }
  },
};
