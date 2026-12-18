# Avisos de cortesía a los proyectos originales de los ports

**Borradores. No se mandó ninguno.** El plan (etapa E1, punto 6) pide avisarle
al autor de cada port web no oficial. Ninguna licencia lo exige: es cortesía,
y sirve para que el proyecto original pueda pedir cambios o una baja. Lo manda
el dueño del hub, por el canal público de cada proyecto, cuando el hub esté
publicado con estos juegos (los links de abajo tienen que andar antes).

Qué conviene revisar antes de mandar cada uno:

- Que la ficha del juego esté en producción y el link "Código fuente exacto"
  y "Scripts y parches del build" abran bien (el segundo apunta a un commit
  del repo del hub y anda recién después del push).
- El canal: un issue o discusión pública del proyecto, no un mail personal.
- Que el texto no prometa nada que el hub no haga (no hay anuncios, no se cobra
  nada, no hay premios).

Los tres van en inglés porque es el idioma de los proyectos.

---

## Hex-a-hop

- **Proyecto:** https://sourceforge.net/projects/hexahop/
- **Canal sugerido:** el tracker de tickets o la lista de discusión del
  proyecto en SourceForge.
- **Commit del port:** `f3fc6e3f4682d8b3dc811849daf420749a136a4a`

> **Subject:** Unofficial web port of Hex-a-hop on Stellar Game Hub
>
> Hello,
>
> Thank you for Hex-a-hop. We made an unofficial browser build of it and
> host it on Stellar Game Hub, a free web game launcher with no ads and no
> payments: https://stellargame.vercel.app/en/games/hex-a-hop
>
> It is built from your repository at commit f3fc6e3f4682 with SDL2 and
> Emscripten, single-threaded, with saves kept in the browser's IndexedDB.
> The page labels it as an unofficial port that you did not make or endorse,
> credits Tom Beaumont and the sound authors listed in data/*.xml, and links
> the GPL text, your commit and our build script and patches:
> https://github.com/Bitcoindefi/stellar-game-hub/tree/main/ports/hex-a-hop
> The *-nonfree sounds are not included.
>
> If you would like anything changed (credits, wording, a link to your site)
> or would prefer that we take it down, just reply here and we will do it.
> The patches are yours to use upstream if any of them is useful.
>
> Best regards,
> Stellar Game Hub

## Passage

- **Proyecto:** https://github.com/jasonrohrer/passage
- **Canal sugerido:** un issue en ese repositorio.
- **Commit del port:** `2f713f261dc907f6feda106ebbee0464eeab791d`
  (minorGems en `2e89fd7d1ffc8bc65d545e0082b62c53799acdf2`)

> **Title:** Unofficial web port of Passage on Stellar Game Hub
>
> Hi Jason,
>
> Thank you for Passage and for placing it in the public domain. We made an
> unofficial browser build of it and host it on Stellar Game Hub, a free web
> game launcher with no ads and no payments:
> https://stellargame.vercel.app/en/games/passage
>
> It is built with Emscripten from this repository at commit 2f713f26 and
> minorGems at 2e89fd7d. The game is unchanged apart from web input (an
> on-screen pad on phones), yielding instead of blocking loops, and settings
> kept in the browser. The page credits you as the author, says it is an
> unofficial port you did not make or endorse, and links the exact commits and
> our build files:
> https://github.com/Bitcoindefi/stellar-game-hub/tree/main/ports/passage
>
> If you would like anything changed or would prefer that we take it down,
> please tell us here and we will do it.
>
> Best regards,
> Stellar Game Hub

## Pingus

- **Proyecto:** https://github.com/Pingus/pingus
- **Canal sugerido:** una discusión o un issue en ese repositorio.
- **Commit del port:** `ef3a8ee41b6bd401efec2db95a0cb9e5be80008e`

> **Title:** Unofficial single-threaded web build of Pingus on Stellar Game Hub
>
> Hello,
>
> Thank you for Pingus. Building on your experimental wasm port, we made an
> unofficial single-threaded browser build and host it on Stellar Game Hub, a
> free web game launcher with no ads and no payments:
> https://stellargame.vercel.app/en/games/pingus
>
> It is built from commit ef3a8ee4 with Emscripten 7.0.5, following
> nix/wasm.nix without Nix. Three small patches: progress is copied to
> IndexedDB after each save, so it survives a reload; build-app.sh accepts
> extra link flags; and a missing #include <istream> for newer libc++. The
> page labels it as an unofficial port you did not make or endorse, credits
> Ingo Ruhnke and the contributors in AUTHORS and data/credits, and links the
> GPL text, your commit and our build script and patches:
> https://github.com/Bitcoindefi/stellar-game-hub/tree/main/ports/pingus
>
> If any of the patches is useful upstream, feel free to take it. If you would
> like anything changed, or would prefer that we take the build down, reply
> here and we will do it.
>
> Best regards,
> Stellar Game Hub

---

Nota: los links a `tree/main/ports/<id>` de los borradores sirven cuando la
rama esté en `main`. Hasta entonces, usar el link fijo de la ficha
(`tree/<commit>/ports/<id>`).
