/**
 * El desafío diario: el tablero que el hub manda para esta persona y este día,
 * jugado con el motor compartido y anotado jugada por jugada. Sin ese tablero,
 * o sin una cuenta que lo pueda firmar, es una práctica y la pantalla lo dice.
 */
(function (window) {
  "use strict";

  const { Run, randomSeed } = window.SGHRun;
  const { MAX_MOVES } = window.SGH2048;
  const { t, locale } = window.SGHTexts;
  const { format } = window.SGHUi;

  /** El contrato acepta la partida de ayer durante la primera hora del día nuevo. */
  const GRACE_MS = 3_600_000;
  const CLOCK_MS = 15_000;
  /** Cuánto se espera el tablero antes de ofrecer una práctica. */
  const PATIENCE_MS = 4_000;
  const LIMIT_WARNING = 500;

  class DailyMode {
    constructor(app) {
      this.app = app;
      this.active = false;
      this.run = null;
      this.best = 0;
      /** El tablero que mandó el hub, o null. */
      this.info = null;
      /** Hay una cuenta para firmar la partida. Sin ella, el tablero del hub también es de práctica. */
      this.signedIn = false;
      /** Todavía puede llegar un tablero. */
      this.waiting = app.hub.embedded;
      this.reason = t.practiceOutside;
      this.clock = 0;
      this.patience = 0;
    }

    // ------------------------------------------------ el tablero de hoy

    /** Llegó `sgh:init`. */
    receive({ player, daily }) {
      this.waiting = false;
      this.info = daily || null;
      this.signedIn = Boolean(player.address);
      this.reason = !this.signedIn ? t.practiceGuest : this.info ? t.practiceReady : t.practiceNone;
      if (this.info) this.dropOldDays();
      this.updatePending();
      // Una práctica sin jugadas no vale nada: se abre directo el tablero de hoy.
      if (this.info && !this.run?.moves.length) this.run = null;
      if (this.active) this.enter();
    }

    /** true si la partida en pantalla es la del desafío y no una práctica. */
    get official() {
      return this.signedIn && this.run.day !== null;
    }

    get storeKey() {
      return this.official ? `daily:${this.run.seed}` : "practice";
    }

    /** Sólo se retoma el tablero de hoy: los de otros días se borran. */
    dropOldDays() {
      const { store } = this.app;
      for (const key of store.keys("daily:")) {
        if (store.read(key)?.day !== this.info.day) store.remove(key);
      }
    }

    load() {
      const { info, app } = this;
      this.run = info ? new Run(info.seed, info.day) : new Run(randomSeed());
      const saved = app.store.read(this.storeKey);
      this.best = Number(saved?.best) || 0;
      const seed = info ? info.seed : saved?.run?.seed;
      this.run = Run.restore(saved?.run, seed, this.run.day) ?? this.run;
    }

    /** Guarda la partida en curso. Una terminada no se retoma: queda sólo la mejor marca. */
    save() {
      const { run, best } = this;
      this.app.store.write(this.storeKey, { day: run.day, best, run: run.end ? null : run.save() });
    }

    /** Hoy hay un tablero y todavía no se terminó ninguna partida en él. */
    updatePending() {
      const open = this.info && this.signedIn;
      this.app.ui.setDailyPending(Boolean(open) && !(this.app.store.read(`daily:${this.info.seed}`)?.best > 0));
    }

    // -------------------------------------------------------- pantalla

    enter() {
      this.active = true;
      if (!this.run && this.waiting) {
        this.showWaiting();
        return;
      }
      window.clearTimeout(this.patience);
      if (!this.run) this.load();
      const { app, run } = this;
      app.ui.closeSheet();
      const action =
        run.day === null ? { label: this.info ? t.playToday : t.practiceNew, onClick: () => this.restart() } : { label: t.stop, onClick: () => this.askStop() };
      const [button] = app.ui.setActions([action]);
      this.stopButton = run.day === null ? null : button;
      app.board.show(run.game.board, true);
      app.tape.set(run.moves, run.moves.length);
      app.hub.score(run.score);
      this.render(0);
      window.clearInterval(this.clock);
      this.clock = window.setInterval(() => this.renderNote(), CLOCK_MS);
      if (run.day === null && this.info) this.offerToday();
      else if (run.end) this.showEnd(0);
    }

    leave() {
      this.active = false;
      window.clearInterval(this.clock);
      window.clearTimeout(this.patience);
    }

    render(added) {
      const { ui } = this.app;
      const { run } = this;
      ui.setScore(run.score, added);
      ui.setMoves(run.moves.length);
      ui.setBest(this.official ? t.bestToday : t.best, Math.max(this.best, run.score));
      ui.setGoals(run.game.maxExponent);
      ui.describeBoard(run.game.board);
      if (this.stopButton) this.stopButton.disabled = run.moves.length === 0 || run.end !== null;
      this.renderNote();
    }

    renderNote() {
      const { run, info, app } = this;
      if (!run) return;
      if (!this.official) {
        app.ui.setNote(this.reason);
        return;
      }
      const left = MAX_MOVES - run.moves.length;
      app.ui.setNote(left <= LIMIT_WARNING && !run.end ? t.nearLimit(format(left)) : `${t.dailyNote} ${this.closing(info.closesAt)}`);
    }

    closing(closesAt) {
      const now = Date.now();
      if (now < closesAt) {
        const minutes = Math.max(1, Math.ceil((closesAt - now) / 60_000));
        return t.closesIn(t.hoursMinutes(Math.floor(minutes / 60), minutes % 60));
      }
      const until = closesAt + GRACE_MS;
      if (now < until) return t.closedUntil(new Date(until).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }));
      return t.closed;
    }

    showWaiting() {
      const { app } = this;
      app.ui.setActions([]);
      app.ui.setNote("");
      app.ui.setScore(0);
      app.ui.setMoves(0);
      app.ui.setBest(t.bestToday, 0);
      app.ui.setGoals(0);
      app.board.show(new Uint8Array(16));
      app.tape.set([], 0);
      const practice = { label: t.practiceMeanwhile, onClick: () => this.practiceMeanwhile() };
      const open = (actions) => app.ui.openSheet({ title: t.waitingTitle, body: t.waitingBody, actions });
      open([]);
      window.clearTimeout(this.patience);
      this.patience = window.setTimeout(() => open([practice]), PATIENCE_MS);
    }

    practiceMeanwhile() {
      this.reason = t.practiceNone;
      this.load();
      this.enter();
    }

    /** El tablero de hoy llegó en medio de una práctica: no se la corta sin preguntar. */
    offerToday() {
      const { app } = this;
      const onStay = () => (this.run.end ? this.showEnd(0) : app.ui.closeSheet());
      app.offerToday({ body: t.readyBody, stay: t.keepPracticing, onStay });
    }

    /** Abre el tablero de hoy, venga de una práctica o de otro modo. */
    playToday() {
      this.run = null;
      if (this.active) this.enter();
      else this.app.go("daily");
    }

    // --------------------------------------------------------- partida

    move(direction) {
      const { app, run } = this;
      if (!run || app.ui.sheetOpen) return;
      const before = run.score;
      const step = run.move(direction);
      if (!step) return;
      app.board.play(step);
      app.tape.set(run.moves, run.moves.length, true);
      app.sound.move(Math.max(0, ...step.merges.map((m) => m.exponent)));
      app.hub.score(run.score);
      app.reach(run.game.maxExponent);
      this.render(run.score - before);
      if (run.end) this.finish();
      else this.save();
    }

    askStop() {
      const { ui } = this.app;
      const stay = () => ui.closeSheet();
      ui.openSheet({
        title: t.stopTitle,
        body: this.official ? t.stopBody(format(this.run.score)) : t.stopPractice(format(this.run.score)),
        actions: [
          {
            label: t.stopConfirm,
            kind: "primary",
            onClick: () => {
              if (this.run.stop()) this.finish();
            },
          },
          { label: t.keepPlaying, onClick: stay },
        ],
        escape: stay,
      });
    }

    finish() {
      const { app, run } = this;
      this.best = Math.max(this.best, run.score);
      if (this.official) app.achieve("daily");
      // Una partida no vuelve a pasar por acá: el hub la recibe una sola vez.
      if (run.day !== null) app.hub.submitRun(run.message());
      this.save();
      this.updatePending();
      this.render(0);
      app.sound.end(run.end !== "over" || run.score >= this.best);
      this.showEnd(run.end === "stopped" ? 0 : 700);
    }

    /** Lo que dice el ticket de una partida confirmada. En el modo de desarrollo del hub no hay contrato, y se dice. */
    confirmedText() {
      return this.run.verified === "simulated"
        ? { stamp: t.simulated, lead: t.simulatedLead, body: t.simulatedNext, good: true }
        : { stamp: t.verified, lead: t.verifiedLead, body: t.verifiedNext, good: true };
    }

    /** El hub avisa que el contrato confirmó una partida. Si es la que está en pantalla, el ticket lo dice. */
    confirm({ day, count, score, simulated }) {
      const { run } = this;
      if (!this.official || !run?.end || run.verified || run.day !== day || run.moves.length !== count || run.score !== score) return;
      run.verified = simulated ? "simulated" : "contract";
      if (this.active) this.app.ui.stamp(this.confirmedText());
    }

    showEnd(delay) {
      const { app, run } = this;
      const result = this.official
        ? {
            title: { over: t.endOver, stopped: t.endStopped, limit: t.endLimit }[run.end],
            ...(run.verified ? this.confirmedText() : { stamp: t.toVerify, lead: t.verifyLead, body: t.verifyNext, good: false }),
          }
        : { title: t.practiceOver, stamp: t.practiceStamp, body: t.practiceOverBody };
      app.ui.openSheet({
        ...result,
        score: run.score,
        facts: t.facts(format(run.moves.length), format(run.maxTile)),
        moves: run.moves,
        actions: [
          { label: t.watch, kind: "primary", onClick: () => this.watch() },
          { label: run.day !== null ? t.sameBoard : this.info ? t.playToday : t.practiceNew, onClick: () => this.restart() },
        ],
        delay,
      });
    }

    /** Otra partida: el mismo tablero si es el de hoy, uno nuevo si es una práctica. */
    restart() {
      const { run } = this;
      if (run.day === null && this.info) {
        this.playToday();
        return;
      }
      this.run = run.day === null ? new Run(randomSeed()) : new Run(run.seed, run.day);
      this.save();
      this.enter();
    }

    watch() {
      const { run } = this;
      this.app.watch({ seed: run.seed, bytes: run.packed(), count: run.moves.length, title: t.replayOwn, own: true, from: "daily" });
    }
  }

  window.SGHDailyMode = DailyMode;
})(window);
