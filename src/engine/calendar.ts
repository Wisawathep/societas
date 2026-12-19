// Game time: month 1 = January of game year 1. All helpers are pure.
export const THM = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'] as const;
export const THF = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'] as const;

/** Calendar month 1-12 of a game month. */
export const cal = (m: number): number => ((m - 1) % 12) + 1;
/** Game year (1-based) of a game month. */
export const yr = (m: number): number => Math.ceil(m / 12);
/** Short Thai label, e.g. "เม.ย. ปีที่ 2". */
export const mLab = (m: number): string => `${THM[cal(m) - 1]} ปีที่ ${yr(m)}`;

/** Game length in months; 0 = endless. Old saves without a length are 12 months. */
export const gameLength = (len: number | null | undefined, fallback: number): number => (len != null ? len : fallback);
