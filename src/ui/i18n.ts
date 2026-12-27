export type Lang = 'en' | 'ar';
const en = {
  poc: 'Technical proof of concept', level: 'Test chamber', record: 'Record echo', commit: 'Release echo',
  cancel: 'Cancel', restart: 'Restart', next: 'Next chamber', again: 'Play again', other: 'العربية',
  won: 'Chamber cleared', time: 'Time', seconds: 's', echoes: 'Echoes',
  hint1: 'The door needs both plates pressed at once. Record yourself walking onto one, then stand on the other.',
  hint2: 'This door closes when a plate is released. You need two echoes, and you need to be quick.',
  keys: 'Move: WASD or arrows · Echo: E or Space · Cancel: Q',
};
const ar: typeof en = {
  poc: 'نموذج تقني أولي', level: 'غرفة الاختبار', record: 'سجّل الصدى', commit: 'أطلق الصدى',
  cancel: 'إلغاء', restart: 'إعادة', next: 'الغرفة التالية', again: 'العب مجددًا', other: 'English',
  won: 'اكتملت الغرفة', time: 'الوقت', seconds: 'ث', echoes: 'الأصداء',
  hint1: 'يحتاج الباب إلى الضغط على اللوحين معًا. سجّل نفسك وأنت تمشي إلى أحدهما، ثم قف على الآخر.',
  hint2: 'يُغلق هذا الباب عند تحرير أي لوح. تحتاج إلى صديين، وإلى السرعة.',
  keys: 'الحركة: WASD أو الأسهم · الصدى: E أو المسافة · الإلغاء: Q',
};
export const STRINGS: Record<Lang, typeof en> = { en, ar };
