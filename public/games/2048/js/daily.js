/**
 * El desafío diario: el tablero que el hub manda para esta persona y este día,
 * jugado con el motor compartido y anotado jugada por jugada. Sin ese tablero
 * es una práctica con una semilla local, y la pantalla lo dice.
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
      /** Todavía puede llegar un tablero. */
      this.waiting = app.hub.embedded;
      this.reason = t.practiceOutside;
      /** La partida que ya se mandó desde que se abrió la página. */
      this.delivered = null;
      this.clock = 0;
      this.patience = 0;
    }

    // ------------------------------------------------ el tablero de hoy

    /** Llegó `sgh:init`. */
    receive({ player, daily }) {
      this.waiting = false;
      this.info = daily || null;
      this.reason = player.address ? t.practiceNone : t.practiceGuest;
      if (this.info) this.dropOldDays();
      this.updatePending();
      // Una práctica sin jugadas no vale nada: se abre directo el tablero de hoy.
      if (this.info && !this.run?.moves.length) this.run = null;
      if (this.active) this.enter();
    }

    get storeKey() {
      return this.run.day === null ? "practice" : `daily:${this.run.seed}`;
    }

    /** Sólo se retoma el tablero de hoy: los de otros días se borran. */
    dropOldDays() {
      const { store } = this.app;
      for (const key of store.keys("daily:")) {
        if (store.read(key)?.run?.day !== this.info.day) store.remove(key);
      }
    }

    load() {
      const { store } = this.app;
      if (this.info) {
        const { seed, day } = this.info;
        const saved = store.read(`daily:${seed}`);
        const run = Run.restore(saved?.run, seed, day);
        this.best = run ? Number(saved.best) || 0 : 0;
        this.run = run ?? new Run(seed, day);
        return;
      }
      const saved = store.read("practice");
      const run = saved?.run && Run.restore(saved.run, saved.run.seed);
      this.best = Number(saved?.best) || 0;
      this.run = run && !run.end ? run : new Run(randomSeed());
    }

    save() {
      this.app.store.write(this.storeKey, { run: this.run.save(), best: this.best });
    }

    /** Hoy hay un tablero y todavía no se terminó ninguna partida en él. */
    updatePending() {
      if (!this.info) return this.app.ui.setDailyPending(false);
      const saved = this.app.store.read(`daily:${this.info.seed}`);
      this.app.ui.setDailyPending(!(saved?.best > 0));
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
      if (run.day === null) {
        app.ui.setActions([{ label: t.practiceNew, onClick: () => this.restart() }]);
        this.stopButton = null;
      } else {
        [this.stopButton] = app.ui.setActions([{ label: t.stop, onClick: () => this.askStop() }]);
      }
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
      ui.setBest(run.day === null ? t.best : t.bestToday, Math.max(this.best, run.score));
      ui.setGoals(run.game.maxExponent);
      ui.describeBoard(run.game.board);
      if (this.stopButton) this.stopButton.disabled = run.moves.length === 0 || run.end !== null;
      this.renderNote();
    }

    renderNote() {
      const { run, info, app } = this;
      if (!run) return;
      if (run.day === null) {
        app.ui.setNote(this.reason);
        return;
      }
      const left = MAX_MOVES - run.moves.length;
      app.ui.setNote(left <= LIMIT_WARNING ? t.nearLimit(format(left)) : `${t.dailyNote} ${this.closing(info.closesAt)}`);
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
      const { ui } = this.app;
      const stay = () => ui.closeSheet();
      ui.openSheet({
        title: t.readyTitle,
        body: t.readyBody,
        actions: [
          { label: t.playToday, kind: "primary", onClick: () => this.playToday() },
          { label: t.keepPracticing, onClick: stay },
        ],
        escape: stay,
      });
    }

    playToday() {
      this.run = null;
      this.enter();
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
        body: t.stopBody(format(this.run.score)),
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
      if (run.day !== null) {
        app.achieve("daily");
        this.send();
      }
      this.save();
      this.updatePending();
      this.render(0);
      app.sound.end(run.end !== "over" || run.score >= this.best);
      this.showEnd(run.end === "stopped" ? 0 : 700);
    }

    /** Manda la partida al hub, una sola vez por partida mientras la página está abierta. */
    send() {
      const { app, run } = this;
      if (this.delivered === run) return;
      this.delivered = run;
      run.sent = true;
      app.hub.submitRun(run.message());
    }

    showEnd(delay) {
      const { app, run } = this;
      const watch = { label: t.watch, onClick: () => this.watch() };
      const base = { stamp: t.unverified, score: run.score, facts: t.facts(format(run.moves.length), format(run.maxTile)), moves: run.moves, delay };
      if (run.day === null) {
        app.ui.openSheet({
          ...base,
          title: t.practiceOver,
          stamp: t.practiceStamp,
          body: t.practiceOverBody,
          actions: [{ label: t.practiceNew, kind: "primary", onClick: () => this.restart() }, watch],
        });
        return;
      }
      const again = { label: t.sameBoard, onClick: () => this.restart() };
      const title = { over: t.endOver, stopped: t.endStopped, limit: t.endLimit }[run.end];
      if (this.delivered === run) {
        app.ui.openSheet({ ...base, title, lead: t.verifyLead, body: t.verifyNext, actions: [{ ...watch, kind: "primary" }, again] });
        return;
      }
      // Terminada antes de recargar: el hub pudo haberla perdido, así que se ofrece mandarla de nuevo.
      const verify = () => {
        this.send();
        this.save();
        this.showEnd(0);
      };
      app.ui.openSheet({ ...base, title, body: t.verifyAgain, actions: [{ label: t.verify, kind: "primary", onClick: verify }, watch, again] });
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
