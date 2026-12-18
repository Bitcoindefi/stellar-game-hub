#!/usr/bin/env python3
# Generates patches/0001-passage-web.patch from a pristine copy of
# passage/gameSource/game.cpp. Every edit asserts exactly one anchor match
# so the patch can never be applied to an unexpected file.
# Usage: make_patch.py <pristine game.cpp> <output game.cpp>
import sys

src_path, out_path = sys.argv[1], sys.argv[2]
with open(src_path, "r", encoding="latin-1", newline="") as f:
    text = f.read()


def once(haystack, needle):
    n = haystack.count(needle)
    assert n == 1, "anchor found %d times: %r" % (n, needle[:80])


# 1. Web helpers, placed right before getKeyDown().
anchor = "char getKeyDown( int inKeyCode ) {\n"
once(text, anchor)
helpers = r'''#ifdef __EMSCRIPTEN__
// Web port (hub web build): key state lives in JavaScript (see the port's
// shell.html). The Emscripten SDL 1 emulation stores key state in a 64 KiB
// table, but its SDL 1.3 headers give the arrow keys keycodes above 2^30,
// so SDL_GetKeyState()[ SDLK_LEFT ] would read outside that table.
// The same JavaScript state also receives the on-screen touch controls.
#include <emscripten.h>

EM_JS( int, webKeyIsDown, ( int inId ), {
    var s = Module[ 'passageKeyState' ];
    return ( s && s[ inId ] ) ? 1 : 0;
    } );

// returns the number of presses (keys, taps, clicks) since the last call
EM_JS( int, webTakePresses, ( void ), {
    var n = Module[ 'passagePresses' ] | 0;
    Module[ 'passagePresses' ] = 0;
    return n;
    } );

// ids shared with shell.html
static int webKeyId( int inKeyCode ) {
    switch( inKeyCode ) {
        case SDLK_LEFT:  return 1;
        case SDLK_RIGHT: return 2;
        case SDLK_UP:    return 3;
        case SDLK_DOWN:  return 4;
        case SDLK_s:     return 5;
        case SDLK_p:     return 6;
        case SDLK_o:     return 7;
        case SDLK_i:     return 8;
        default:         return 0;
        }
    }
#endif



'''
text = text.replace(anchor, helpers + anchor)

# 2. getKeyDown() reads the JavaScript key state on the web.
text = text.replace(
    anchor,
    anchor + "#ifdef __EMSCRIPTEN__\n"
    "    return webKeyIsDown( webKeyId( inKeyCode ) );\n"
    "#else\n",
)
anchor = "return keys[ inKeyCode ] == SDL_PRESSED;\n"
once(text, anchor)
text = text.replace(anchor, anchor + "#endif\n")

# 3. waitForKeyOrButton() cannot block the browser: poll and yield.
anchor = "char waitForKeyOrButton() {\n    SDL_Event event;\n"
once(text, anchor)
text = text.replace(
    anchor,
    anchor + "#ifdef __EMSCRIPTEN__\n"
    "    // forget presses made before we started waiting\n"
    "    webTakePresses();\n"
    "    while( SDL_PollEvent( &event ) ) {\n"
    "        }\n"
    "    while( true ) {\n"
    "        while( SDL_PollEvent( &event ) ) {\n"
    "            if( event.type == SDL_KEYDOWN ) {\n"
    "                return true;\n"
    "                }\n"
    "            }\n"
    "        if( webTakePresses() > 0 ) {\n"
    "            return true;\n"
    "            }\n"
    "        // yield to the browser (needs ASYNCIFY)\n"
    "        emscripten_sleep( 20 );\n"
    "        }\n"
    "#endif\n",
)

# 4. Frame pacing: always yield to the browser once per frame.
anchor = (
    "        if( extraTime > 0 ) {\n"
    "            Thread::staticSleep( (int)( extraTime * 1000 ) );\n"
    "            }\n"
)
once(text, anchor)
text = text.replace(
    anchor,
    "#ifdef __EMSCRIPTEN__\n"
    "        // yield to the browser every frame, even when the frame ran long\n"
    "        emscripten_sleep( extraTime > 0 ? (int)( extraTime * 1000 ) : 0 );\n"
    "#else\n" + anchor + "#endif\n",
)

# 5. The blow-up (b) and fullscreen (f) keys resize the SDL window; on the
#    web the page scales the canvas, so both keys are left out.
anchor = "        if( getKeyDown( SDLK_b ) ) {\n"
once(text, anchor)
text = text.replace(anchor, "#ifndef __EMSCRIPTEN__\n" + anchor)
anchor = "        if( getKeyDown( SDLK_LEFT ) || getJoyPushed( SDL_HAT_LEFT ) ) {\n"
once(text, anchor)
text = text.replace(anchor, "#endif\n\n" + anchor)

# 6. Quitting (q, Escape, window close) has no meaning inside a web page:
#    on the web those keys end the current life and return to the title.
lines = text.split("\n")
out = []
wrapped = 0
for i, line in enumerate(lines):
    if line.strip() == "quit = true;" and i > 0 and lines[i - 1].strip() == "done = true;":
        out.append("#ifndef __EMSCRIPTEN__")
        out.append(line)
        out.append("#endif")
        wrapped += 1
    else:
        out.append(line)
assert wrapped == 3, "expected 3 quit sites, found %d" % wrapped
text = "\n".join(out)

with open(out_path, "w", encoding="latin-1", newline="") as f:
    f.write(text)
print("patched game.cpp written")
