// Passage web port: persistence through IDBFS.
//
// Passage keeps no progress and no score table: a life lasts five minutes
// by design. The only files it reads besides its art are the settings in
// settings/*.ini. On the web that folder is an IDBFS mount, so any setting
// survives a reload. Defaults ship in the data package under /defaults and
// are copied in when missing.
//
// When IndexedDB is unavailable (an opaque-origin iframe sandbox, private
// modes, quota errors) the folder stays in memory and the game still runs.

Module['preRun'] = Module['preRun'] || [];
Module['preRun'].push(function passageMountSettings() {
  var dir = '/settings';
  FS.mkdir(dir);
  Module['passagePersistent'] = false;

  var probeOk = false;
  try {
    // Touching indexedDB throws SecurityError in an opaque origin.
    probeOk = typeof indexedDB !== 'undefined' && !!indexedDB;
  } catch (e) {
    probeOk = false;
  }
  if (!probeOk) {
    console.info('[passage] IndexedDB unavailable, settings kept in memory');
    return;
  }

  try {
    FS.mount(IDBFS, {}, dir);
  } catch (e) {
    console.info('[passage] IDBFS mount failed, settings kept in memory');
    return;
  }

  var dep = 'passage-idbfs';
  var done = false;
  addRunDependency(dep);
  var finish = function (ok, why) {
    if (done) return;
    done = true;
    Module['passagePersistent'] = ok;
    if (!ok) {
      console.info('[passage] settings kept in memory: ' + why);
    }
    removeRunDependency(dep);
  };
  // Never let a stuck IndexedDB block the game.
  setTimeout(function () { finish(false, 'IndexedDB timeout'); }, 4000);
  try {
    FS.syncfs(true, function (err) {
      finish(!err, err ? String(err && err.message || err) : '');
    });
  } catch (e) {
    finish(false, String(e && e.message || e));
  }
});

Module['passageSave'] = function passageSave(cb) {
  if (!Module['passagePersistent']) { if (cb) cb(false); return; }
  try {
    FS.syncfs(false, function (err) {
      if (err) console.info('[passage] could not save settings');
      if (cb) cb(!err);
    });
  } catch (e) {
    if (cb) cb(false);
  }
};

Module['onRuntimeInitialized'] = function passageSeedSettings() {
  var copied = 0;
  var kept = 0;
  try {
    var names = FS.readdir('/defaults/settings');
    for (var i = 0; i < names.length; i++) {
      var name = names[i];
      if (name === '.' || name === '..') continue;
      var target = '/settings/' + name;
      if (FS.analyzePath(target).exists) { kept++; continue; }
      FS.writeFile(target, FS.readFile('/defaults/settings/' + name));
      copied++;
    }
  } catch (e) {
    console.warn('[passage] could not prepare settings: ' + (e && e.message || e));
  }
  console.info('[passage] settings ready (' + kept + ' restored, ' + copied +
    ' defaults, persistent=' + !!Module['passagePersistent'] + ')');
  if (copied > 0) Module['passageSave']();
};

if (typeof addEventListener === 'function') {
  addEventListener('pagehide', function () { Module['passageSave'](); });
  addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') Module['passageSave']();
  });
}
