/**
 * El modo clásico: el GameManager, la grilla y el guardado originales de
 * Gabriele Cirulli, sin tocar. Acá sólo se traduce lo que ese código le pasaba
 * a su actuador a jugadas para el tablero nuevo, y se le avisa al hub.
 */
(function (window) {
  "use strict";

  const { GameManager, LocalStorageManager } = window;
  const { t } = window.SGHTexts;
  const { format } = window.SGHUi;

  const exponentOf = (tile) => Math.round(Math.log2(tile.value));
  const cellOf = ({ x, y }) => x * 4 + y;

  /** La grilla original a los exponentes que usa el tablero. */
  function readGrid(grid) {
    const cells = new Uint8Array(16);
    const step = { slides: [], merges: [], spawn: null };
    grid.eachCell((x, y, tile) => {
      if (!tile) return;
      cells[cellOf(tile)] = exponentOf(tile);
      if (tile.mergedFrom) {
        for (const part of tile.mergedFrom) step.slides.push({ from: cellOf(part.previousPosition), to: cellOf(part), exponent: exponentOf(part) });
        step.merges.push({ cell: cellOf(tile), exponent: exponentOf(tile) });
      } else if (tile.previousPosition) {
        step.slides.push({ from: cellOf(tile.previousPosition), to: cellOf(tile), exponent: exponentOf(tile) });
      } else step.spawn = { cell: cellOf(tile), exponent: exponentOf(tile) };
    });
    return { cells, step };
  }

  /** `new` sobre esto devuelve `object`: así el GameManager recibe piezas ya armadas. */
  const giving = (object) =>
    function () {
      return object;
    };

  class ClassicMode {
    constructor(app) {
      this.app = app;
      this.active = false;
      this.state = null;
      /** Ya se movió algo desde que se abrió el juego. */
      this.played = false;
      const handlers = {};
      this.emit = (event, data) => handlers[event](data);
      const input = {
        on: (event, handler) => {
          handlers[event] = handler;
        },
      };
      const actuator = {
        actuate: (grid, state) => this.update(grid, state),
        continueGame: () => this.active && app.ui.closeSheet(),
      };
      this.manager = new GameManager(4, giving(input), giving(actuator), LocalStorageManager);
    }

    enter() {
      this.active = true;
      const { app } = this;
      app.ui.setActions([{ label: t.newGame, onClick: () => this.restart() }]);
      app.ui.setNote(t.classicNote);
      app.board.show(this.state.cells, true);
      this.render(0);
      app.hub.score(this.state.score);
      if (this.state.terminated) this.showEnd(0);
    }

    leave() {
      this.active = false;
    }

    move(direction) {
      if (!this.app.ui.sheetOpen) this.emit("move", direction);
    }

    /** El tablero de hoy llegó tarde y acá ya se está jugando. */
    offerToday() {
      const { app } = this;
      const onStay = () => (this.state.terminated ? this.showEnd(0) : app.ui.closeSheet());
      app.offerToday({ body: t.readyClassic, stay: t.keepPlaying, onStay });
    }

    restart() {
      // Lo jugado hasta acá cuenta para el récord del hub aunque no haya terminado.
      if (this.state.score > 0 && !this.state.over) this.app.hub.submit(this.state.score);
      this.emit("restart");
    }

    keepPlaying() {
      this.state.terminated = false;
      this.emit("keepPlaying");
    }

    /** Lo llama el GameManager al empezar y en cada jugada. */
    update(grid, state) {
      const { app } = this;
      const { cells, step } = readGrid(grid);
      const before = this.state;
      this.state = { cells, ...state, bestScore: Number(state.bestScore) };
      if (!this.active) return;

      if (step.slides.length === 0) {
        app.board.show(cells, true);
        this.render(0);
        app.hub.score(state.score);
        return;
      }
      this.played = true;
      app.board.play(step);
      app.sound.move(Math.max(0, ...step.merges.map((m) => m.exponent)));
      this.render(state.score - before.score);
      app.hub.score(state.score);
      app.reach(Math.max(...cells));
      if (state.won && !before.won) app.hub.submit(state.score);
      if (state.over) {
        this.isRecord = state.score > 0 && this.state.bestScore === state.score;
        app.hub.gameOver(state.score);
      }
      if (state.terminated) this.showEnd(700);
    }

    render(added) {
      const { ui } = this.app;
      ui.setScore(this.state.score, added);
      ui.setBest(t.best, this.state.bestScore);
      ui.setGoals(Math.max(...this.state.cells));
      ui.describeBoard(this.state.cells);
    }

    showEnd(delay) {
      const { ui, sound } = this.app;
      const { over, score, bestScore } = this.state;
      const again = { label: t.newGame, onClick: () => this.restart() };
      if (delay) sound.end(!over);
      if (over) {
        ui.openSheet({
          title: t.lostTitle,
          score,
          body: this.isRecord ? t.lostRecord : t.lostBody(format(bestScore)),
          actions: [{ ...again, kind: "primary" }],
          delay,
        });
        return;
      }
      ui.openSheet({
        title: t.wonTitle,
        score,
        body: t.wonBody,
        actions: [{ label: t.keepPlaying, kind: "primary", onClick: () => this.keepPlaying() }, again],
        delay,
      });
    }
  }

  window.SGHClassicMode = ClassicMode;
})(window);
