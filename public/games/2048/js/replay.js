/**
 * La repetición: una partida guardada que se vuelve a jugar sola, con pausa,
 * velocidad y barra de avance. Es la misma cuenta que hace el contrato.
 */
(function (window) {
  "use strict";

  const { document } = window;
  const { Playback } = window.SGHRun;
  const { drawStrip } = window.SGHTape;
  const { t } = window.SGHTexts;
  const { format, byId } = window.SGHUi;

  /** Una jugada cada tantos ms, a velocidad 1. */
  const BEAT = 260;
  const SPEEDS = [1, 4, 16];
  /** Por debajo de esto no se llega a ver el desliz: se muestra el tablero ya movido. */
  const ANIMATED_BEAT = 50;

  /** La velocidad inicial: que una partida larga no dure más de un par de minutos. */
  const startSpeed = (count) => (count <= 240 ? 1 : count <= 1500 ? 4 : 16);

  class ReplayMode {
    constructor(app) {
      this.app = app;
      this.active = false;
      this.source = null;
      this.playback = null;
      this.playing = false;
      this.speed = 1;
      this.last = 0;
      this.frame = 0;

      byId("player-toggle").addEventListener("click", () => this.toggle());
      byId("player-speed").addEventListener("click", () => {
        this.speed = SPEEDS[(SPEEDS.indexOf(this.speed) + 1) % SPEEDS.length];
        this.renderControls();
      });
      byId("player-seek").addEventListener("input", (event) => this.seek(Number(event.target.value)));
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) this.pause();
      });
    }

    /** `source`: { seed, bytes, count, title, own, from }. `from` es el modo al que se vuelve. */
    open(source) {
      this.source = source;
      try {
        this.playback = new Playback(source.seed, source.bytes, source.count);
      } catch {
        this.playback = null;
      }
    }

    enter() {
      const { app, source, playback } = this;
      this.active = true;
      const label = source.own ? t.replayBack : source.from === "daily" ? t.replayPlayMine : t.replayExit;
      const exit = { label, onClick: () => app.go(source.from) };
      this.exit = exit;
      app.ui.closeSheet();
      app.ui.setActions([exit]);
      app.ui.setNote(source.title);
      byId("player").hidden = !playback;
      if (!playback) {
        app.board.show(new Uint8Array(16));
        app.tape.set([], 0);
        app.ui.setScore(0);
        app.ui.setMoves(0);
        app.ui.openSheet({ title: t.replayBroken, body: t.replayBrokenBody, actions: [{ ...exit, kind: "primary" }] });
        return;
      }
      playback.seek(0);
      this.speed = startSpeed(playback.moves.length);
      byId("player-seek").max = String(playback.moves.length);
      app.board.show(playback.game.board, true);
      this.render(0);
      this.renderControls();
      // Con menos movimiento pedido, no arranca sola.
      if (!app.reduced()) this.play();
    }

    leave() {
      this.active = false;
      this.pause();
    }

    move() {}

    toggle() {
      if (!this.playback) return;
      if (this.playing) this.pause();
      else this.play();
    }

    play() {
      const { app, playback } = this;
      app.ui.closeSheet();
      if (playback.done) {
        playback.seek(0);
        app.board.show(playback.game.board, true);
        this.render(0);
      }
      this.playing = true;
      this.renderControls();
      this.last = window.performance.now() + BEAT;
      window.cancelAnimationFrame(this.frame);
      this.frame = window.requestAnimationFrame((now) => this.tick(now));
    }

    pause() {
      this.playing = false;
      window.cancelAnimationFrame(this.frame);
      this.renderControls();
    }

    tick(now) {
      if (!this.playing) return;
      const { app, playback } = this;
      const beat = BEAT / this.speed;
      const due = Math.floor((now - this.last) / beat);
      if (due > 0) {
        this.last += due * beat;
        const before = playback.game.score;
        if (due === 1 && beat >= ANIMATED_BEAT) {
          const step = playback.next();
          app.board.play(step, Math.min(1, beat / BEAT));
          if (this.speed === 1) app.sound.move(Math.max(0, ...step.merges.map((m) => m.exponent)));
        } else {
          playback.seek(playback.at + due);
          app.board.show(playback.game.board);
        }
        this.render(this.speed === 1 ? playback.game.score - before : 0);
      }
      if (playback.done) {
        this.pause();
        this.showEnd();
        return;
      }
      this.frame = window.requestAnimationFrame((next) => this.tick(next));
    }

    seek(at) {
      const { app, playback } = this;
      if (!playback) return;
      app.ui.closeSheet();
      playback.seek(at);
      this.last = window.performance.now() + BEAT;
      app.board.show(playback.game.board);
      this.render(0);
      if (playback.done) {
        this.pause();
        this.showEnd();
      }
    }

    render(added) {
      const { app, playback, source } = this;
      const { game, at, moves } = playback;
      app.ui.setScore(game.score, added);
      app.ui.setMoves(at);
      app.ui.setBest(t.replayFinal, playback.result.score);
      app.ui.setNote(source.title);
      app.ui.setGoals(game.maxExponent);
      app.ui.describeBoard(game.board);
      app.tape.set(moves, at, this.speed === 1);
      const seek = byId("player-seek");
      seek.value = String(at);
      seek.setAttribute("aria-valuetext", t.replayAt(format(at), format(moves.length)));
      this.drawProgress();
    }

    drawProgress() {
      if (this.playback) drawStrip(byId("player-strip"), this.playback.moves, this.playback.at);
    }

    renderControls() {
      const toggle = byId("player-toggle");
      toggle.classList.toggle("on", this.playing);
      toggle.setAttribute("aria-label", this.playing ? t.replayPause : t.replayPlay);
      const speed = byId("player-speed");
      speed.textContent = `${this.speed}×`;
      speed.setAttribute("aria-label", t.replaySpeed(this.speed));
    }

    showEnd() {
      const { app, playback, source } = this;
      const { score, count, maxTile } = playback.result;
      app.ui.openSheet({
        title: t.replayEnd,
        score,
        facts: t.facts(format(count), format(maxTile)),
        moves: playback.moves,
        body: source.title,
        actions: [{ ...this.exit, kind: "primary" }, { label: t.replayAgain, onClick: () => this.play() }],
        delay: 700,
      });
    }
  }

  window.SGHReplayMode = ReplayMode;
})(window);
