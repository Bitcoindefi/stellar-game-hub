// Pingus web port: runs inside the Emscripten module, before main().
// Emscripten 7 no longer lists IDBFS in FS.filesystems, so hand the
// backend to the shell, which mounts /pingus-user on IndexedDB.
Module['pingusIDBFS'] = function () { return IDBFS; };
