import './hud.css';
import type { Session } from '../app/session';
import { TICK_RATE } from '../core/constants';
import { HINTS, LEVEL_NAMES, STRINGS, type Lang } from './i18n';

export interface HudActions { echo(): void; cancel(): void; restart(): void; language(lang: Lang): void }

/** DOM overlay: gives native text shaping, bidi, focus handling and screen-reader access. */
export class Hud {
  private readonly $: Record<string, HTMLElement> = {};
  private lastKey = '';
  constructor(private readonly root: HTMLElement, private readonly actions: HudActions, private lang: Lang) { this.render(); }

  private render(): void {
    const t = STRINGS[this.lang];
    document.documentElement.lang = this.lang;
    document.documentElement.dir = this.lang === 'ar' ? 'rtl' : 'ltr';
    this.root.innerHTML = `
      <div class="top"><div><div class="title" data-r="title"></div><div class="sub">${t.world}</div></div>
        <div class="row"><button data-r="restart">${t.restart}</button><button data-r="lang">${t.other}</button></div></div>
      <p class="hint" data-r="hint" role="status"></p>
      <div class="bottom"><div class="keys" data-r="keys">${t.keys}</div>
        <div class="actions"><span class="sub">${t.echoes}<span class="pips" data-r="pips"></span></span>
          <button data-r="cancel">${t.cancel}</button>
          <button class="echo" data-r="echo"><div class="fill" data-r="fill"></div><span data-r="echoText"></span></button></div></div>
      <div class="win" data-r="win" role="dialog"><div class="card"><h2>${t.won}</h2><p data-r="time"></p>
        <div class="row"><button data-r="again">${t.again}</button></div></div></div>`;
    this.root.querySelectorAll<HTMLElement>('[data-r]').forEach((el) => { this.$[el.dataset.r!] = el; });
    const on = (key: string, fn: () => void, event = 'click') => this.$[key]!.addEventListener(event, (e) => {
      fn();
      // Keep Space/Enter driving the game rather than re-pressing the last button.
      (e.currentTarget as HTMLElement).blur();
    });
    on('restart', () => this.actions.restart());
    on('again', () => this.actions.restart());
    on('cancel', () => this.actions.cancel());
    // pointerdown, not click: recording must start the instant the thumb lands.
    on('echo', () => this.actions.echo(), 'pointerdown');
    on('lang', () => { this.lang = this.lang === 'en' ? 'ar' : 'en'; this.actions.language(this.lang); this.render(); });
    this.lastKey = '';
  }

  update(session: Session): void {
    const s = session.state, { def } = session.level, t = STRINGS[this.lang];
    if (s.recording) this.$.fill!.style.transform = `scaleX(${s.recording.xs.length / def.echo.recordTicks})`;
    const hint = session.hint();
    const key = [def.id, hint, !!s.recording, s.echoes.length, s.dead > 0, s.won].join();
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.$.title!.textContent = LEVEL_NAMES[this.lang][def.id] ?? def.id;
    const text = s.dead ? t.dead : (hint && HINTS[this.lang][hint]) || '';
    this.$.hint!.textContent = text;
    this.$.hint!.classList.toggle('show', !!text);
    this.$.hint!.classList.toggle('alert', s.dead > 0);
    // Controls have been learned once an echo has been released.
    this.$.keys!.style.visibility = s.nextEchoId > 1 ? 'hidden' : 'visible';
    this.$.echo!.classList.toggle('rec', !!s.recording);
    this.$.echoText!.textContent = s.recording ? t.commit : t.record;
    if (!s.recording) this.$.fill!.style.transform = 'scaleX(0)';
    this.$.pips!.innerHTML = Array.from({ length: def.echo.max }, (_, i) => `<i class="${i < s.echoes.length ? 'on' : ''}"></i>`).join('');
    const wasShown = this.$.win!.classList.contains('show');
    this.$.win!.classList.toggle('show', s.won);
    if (s.won && !wasShown) this.$.again!.focus();
    this.$.time!.textContent = `${t.time}: ${(s.tick / TICK_RATE).toFixed(2)} ${t.seconds} · ${t.deaths}: ${s.deaths}`;
  }
}
