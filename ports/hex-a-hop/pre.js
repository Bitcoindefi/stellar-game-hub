// Hex-a-hop web port: runs before main().
// 1. Saved games live in /home/web_user/.hex-a-hop, backed by IndexedDB (IDBFS).
// 2. Browsers start audio suspended until a user gesture: resume it on first input.
(function () {
  if (!Module.preRun) Module.preRun = [];
  else if (typeof Module.preRun === 'function') Module.preRun = [Module.preRun];

  Module.preRun.push(function () {
    var dir = '/home/web_user/.hex-a-hop';
    addRunDependency('hah-idbfs');
    var done = function (err) {
      if (err) console.warn('hex-a-hop: saved games unavailable', err);
      removeRunDependency('hah-idbfs');
    };
    try {
      FS.mkdirTree(dir);
      FS.mount(IDBFS, {}, dir);
      FS.syncfs(true, done);
    } catch (e) {
      done(e);
    }
  });

  function resumeAudio() {
    var sdl = Module['SDL2'];
    var ctx = sdl && sdl.audioContext;
    if (ctx && ctx.state === 'suspended' && ctx.resume) {
      ctx.resume().catch(function () {});
    }
  }
  ['pointerdown', 'mousedown', 'touchend', 'keydown'].forEach(function (type) {
    window.addEventListener(type, resumeAudio, true);
  });
})();
