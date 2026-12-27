import './hud.css';
import type { Session } from '../app/session';
import { TICK_RATE } from '../core/constants';
import { STRINGS, type Lang } from './i18n';

export interface HudActions { echo(): void; cancel(): void; restart(): void; next(): void; language(lang: Lang): void }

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
      <div class="top"><div><div class="title" data-r="title"></div><div class="sub">${t.poc}</div><div class="hint" data-r="hint"></div></div>
        <div class="row"><button data-r="restart">${t.restart}</button><button data-r="lang">${t.other}</button></div></div>
      <div class="bottom"><div class="keys">${t.keys}</div>
        <div class="actions"><span class="sub">${t.echoes}<span class="pips" data-r="pips"></span></span>
          <button data-r="cancel">${t.cancel}</button>
          <button class="echo" data-r="echo"><div class="fill" data-r="fill"></div><span data-r="echoText"></span></button></div></div>
      <div class="win" data-r="win" role="dialog"><div class="card"><h2>${t.won}</h2><p data-r="time"></p>
        <div class="row"><button data-r="again">${t.again}</button><button data-r="next">${t.next}</button></div></div></div>`;
    this.root.querySelectorAll<HTMLElement>('[data-r]').forEach((el) => { this.$[el.dataset.r!] = el; });
    const on = (key: string, fn: () => void, event = 'click') => this.$[key]!.addEventListener(event, (e) => {
      fn();
      // Keep Space/Enter driving the game rather than re-pressing the last button.
      (e.currentTarget as HTMLElement).blur();
    });
    on('restart', () => this.actions.restart());
    on('again', () => this.actions.restart());
    on('next', () => this.actions.next());
    on('cancel', () => this.actions.cancel());
    // pointerdown, not click: recording must start the instant the thumb lands.
    on('echo', () => this.actions.echo(), 'pointerdown');
    on('lang', () => { this.lang = this.lang === 'en' ? 'ar' : 'en'; this.actions.language(this.lang); this.render(); });
    this.lastKey = '';
  }

  update(session: Session, levelIndex: number): void {
    const s = session.state, t = STRINGS[this.lang], rules = session.level.def.echo;
    if (s.recording) this.$.fill!.style.transform = `scaleX(${s.recording.xs.length / rules.recordTicks})`;
    const key = [levelIndex, !!s.recording, s.echoes.length, s.nextEchoId > 1, s.won].join();
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.$.title!.textContent = `${t.level} ${levelIndex + 1}`;
    this.$.hint!.textContent = levelIndex === 0 ? t.hint1 : t.hint2;
    // The hint has done its job once an echo exists; clear it off the playfield.
    this.$.hint!.style.visibility = s.nextEchoId > 1 ? 'hidden' : 'visible';
    this.$.echo!.classList.toggle('rec', !!s.recording);
    this.$.echoText!.textContent = s.recording ? t.commit : t.record;
    if (!s.recording) this.$.fill!.style.transform = 'scaleX(0)';
    this.$.pips!.innerHTML = Array.from({ length: rules.max }, (_, i) => `<i class="${i < s.echoes.length ? 'on' : ''}"></i>`).join('');
    this.$.win!.classList.toggle('show', s.won);
    this.$.time!.textContent = `${t.time}: ${(s.tick / TICK_RATE).toFixed(2)} ${t.seconds}`;
  }
}
