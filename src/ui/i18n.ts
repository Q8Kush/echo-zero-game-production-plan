export type Lang = 'en' | 'ar';
const en = {
  world: 'World 1: The Fallen City', record: 'Record echo', commit: 'Release echo',
  cancel: 'Cancel', restart: 'Restart', again: 'Play again', other: 'العربية',
  won: 'Zone cleared', time: 'Time', seconds: 's', echoes: 'Echoes', deaths: 'Deaths',
  dead: 'Signal lost. Rebuilding you at the start.',
  keys: 'Move: WASD or arrows · Echo: E or Space · Cancel: Q · Restart: R',
};
const ar: typeof en = {
  world: 'العالم الأول: المدينة الساقطة', record: 'سجّل الصدى', commit: 'أطلق الصدى',
  cancel: 'إلغاء', restart: 'إعادة', again: 'العب مجددًا', other: 'English',
  won: 'اكتملت المنطقة', time: 'الوقت', seconds: 'ث', echoes: 'الأصداء', deaths: 'مرات الموت',
  dead: 'انقطعت الإشارة. أعيد بناءك عند البداية.',
  keys: 'الحركة: WASD أو الأسهم · الصدى: E أو المسافة · الإلغاء: Q · الإعادة: R',
};
export const STRINGS: Record<Lang, typeof en> = { en, ar };

export const LEVEL_NAMES: Record<Lang, Record<string, string>> = {
  en: { 'w1-04': 'First Echo' },
  ar: { 'w1-04': 'الصدى الأول' },
};
/** ORION's guidance, by the key Session.hint() returns. */
export const HINTS: Record<Lang, Record<string, string>> = {
  en: {
    recording: 'Recording you now. Finish on a plate, then release the echo.',
    plate: 'You are awake, ZERO. The glowing plate powers the orange door. Step on it.',
    echo: 'Two plates, one of you. Walk near a plate, record yourself stepping onto it, then release.',
    echoEcho: 'That is you, a moment ago. Hurry to the other plate while it holds.',
    drone: 'Stand on that plate and the drone will end you. It cannot touch an echo.',
    droneEcho: 'Your echo is safe there. Go to the door while the plate is down.',
  },
  ar: {
    recording: 'أسجّل حركتك الآن. توقّف على لوح، ثم أطلق الصدى.',
    plate: 'لقد استيقظت يا زيرو. اللوح المضيء يشغّل الباب البرتقالي. قف عليه.',
    echo: 'لوحان وأنت واحد. اقترب من لوح، سجّل نفسك وأنت تخطو عليه، ثم أطلق الصدى.',
    echoEcho: 'هذا أنت قبل لحظات. أسرع إلى اللوح الآخر ما دام ثابتًا.',
    drone: 'إن وقفت على ذلك اللوح فستقضي عليك الطائرة. لكنها لا تمسّ الصدى.',
    droneEcho: 'صداك آمن هناك. اذهب إلى الباب ما دام اللوح مضغوطًا.',
  },
};
