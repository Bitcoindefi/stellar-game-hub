import re
from pathlib import Path

from common import Edit, Game, Vendor, gtag_block

# Los archivos propios del hub: se escriben enteros en el build, con la misma ruta.
EXTRA = Path(__file__).resolve().parents[1] / "extra" / "evolve"
OWN = {f.relative_to(EXTRA).as_posix(): f.read_text(encoding="utf-8") for f in sorted(EXTRA.rglob("*")) if f.is_file()}

EVOLVE_LIBS = [
    Vendor("https://unpkg.com/jquery@3.6.3/dist/jquery.min.js", "lib/vendor/jquery-3.6.3.min.js",
           "a6f3f0faea4b3d48e03176341bef0ed3151ffbf226d4c6635f1c6039c0500575", "sha384-Ft/vb48LwsAEtgltj7o+6vtS2esTU9PCpDqcXs4OCVQFZu5BqprHtUCZ4kjK+bpE"),
    Vendor("https://unpkg.com/vue@2.7.14/dist/vue.min.js", "lib/vendor/vue-2.7.14.min.js",
           "d601f229247b261d18181988f7337b3f652165187f3c22a109821a50ea96a0f9", "sha384-05dHfbm/L0COkFLQ5ghEDllrtj0kD1/46h3bAPxuPjWq9/IDglEo6RtZefYkYfpk"),
    Vendor("https://unpkg.com/buefy@0.9.22/dist/buefy.min.js", "lib/vendor/buefy-0.9.22.min.js",
           "2b7930132457dacc2b82fd78aafd54118f77fd68d1a2c575babba5728df27c65", "sha384-SsYfCnxxJJlTFm+xZU2q9KLeF0LureHv8EYGBhKyFNiAGP5ufOhhryh1fKVdq6N7"),
    Vendor("https://unpkg.com/@popperjs/core@2.9.2/dist/umd/popper.min.js", "lib/vendor/popper-2.9.2.min.js",
           "5a07c69f9061eb12e39a031358a4f567f30a002ad6182639ac84fd1bda2f6e65", "sha384-IQsoLXl5PILFhosVNubq5LC7Qb9DXgDA9i+tQ8Zj3iwWAwPtgFTxbJ8NT4GN1R8p"),
    Vendor("https://unpkg.com/sortablejs@1.10.2/Sortable.min.js", "lib/vendor/sortable-1.10.2.min.js",
           "f16c34735a8a0cc7474f6fb7b37dfaf64cd25dc808aefab34b0ce3759e6a1c3b", "sha384-6qM1TfKo1alBw3Uw9AWXnaY5h0G3ScEjxtUm4TwRJm7HRmDX8UfiDleTAEEg5vIe"),
    Vendor("https://unpkg.com/chart.js@3.8.2/dist/chart.min.js", "lib/vendor/chart-3.8.2.min.js",
           "b2b67bc02e022e563417d5058e2ebc753c18250e68f7742eab6fa2c90e201ff2", "sha384-z7c1KnSCkMpfoib43Lq1v2pokQC8cdqBWmH2qiyH2KkmNv60hACtZUjoCEkp1Y08"),
]

GAME = Game(
    id="evolve",
    src="evolve",
    repo="https://github.com/pmotschmann/Evolve",
    commit="3436358dcd03d9f9e071d51ea071e0a78c0322e4",
    code_license="MPL-2.0",
    assets_license="MPL-2.0 (Weather Icons: SIL OFL 1.1 y MIT)",
    holder="pmotschmann y colaboradores de Evolve",
    include=["index.html", "wiki.html", "save.html", "evolved.ico", "evolved-light.ico", "evolve", "lib", "font", "strings", "wiki"],
    exclude=["strings/checkStrings.py", "strings/convert zh-CN to zh-TW using opencc.py"],
    licenses=["LICENSE"],
    shim=["index.html", "wiki.html", "save.html"],
    edits=[
        Edit("index.html", r"[ \t]*<link rel=\"stylesheet\" href=\"https://fonts\.googleapis\.com/css\?family=Lato&display=swap\">\n", "", regex=True),
        gtag_block("G-CPC46V71CB"),
        Edit("wiki.html", r"[ \t]*<link href=\"https://fonts\.googleapis\.com/css\?family=Lato&display=swap\" rel=\"stylesheet\">\n", "", regex=True),
        Edit(
            "wiki.html",
            r"[ \t]*<script async src=\"https://www\.googletagmanager\.com/gtag/js\?id=G-CPC46V71CB\"></script>\n[ \t]*<script>\n(?:[^\n]*\n){1,6}?[ \t]*</script>\n",
            "",
            regex=True,
        ),
        Edit(
            "save.html",
            r"[ \t]*<script async src=\"https://www\.googletagmanager\.com/gtag/js\?id=G-CPC46V71CB\"></script>\n[ \t]*<script>\n(?:[^\n]*\n){1,6}?[ \t]*</script>\n",
            "",
            regex=True,
        ),
        *[
            Edit(page, rf"<script src=\"{re.escape(v.url)}\" integrity=\"{re.escape(v.sri)}\" crossorigin=\"anonymous\"></script>", f'<script src="{v.dest}"></script>', regex=True)
            for page, libs in (("index.html", EVOLVE_LIBS), ("wiki.html", EVOLVE_LIBS[:4]))
            for v in libs
        ],
        Edit("index.html", '    <link rel="stylesheet" type="text/css" href="evolve/evolve.css">\n', '    <link rel="stylesheet" type="text/css" href="evolve/evolve.css">\n    <link rel="stylesheet" type="text/css" href="evolve/hub-phone.css">\n'),
    ],
    extra=OWN,
    vendor=EVOLVE_LIBS,
    changes=[
        "Saca Google Analytics (gtag) de index.html, wiki.html y save.html.",
        "Saca la hoja de Google Fonts (Lato): el juego usa la fuente del sistema.",
        "En un teléfono (evolve/hub-phone.css) la columna de los avisos y los recursos ocupa lo que necesita, así el primer botón se ve sin desplazar, y el pie va al final de la página.",
        "No copia los scripts de traducción de strings/ (.py), que no se sirven.",
        "jQuery, Vue, Buefy, Popper, SortableJS y Chart.js se cargan de lib/vendor/ en vez de unpkg.com: son las mismas versiones, verificadas con el SRI que trae el original (todas MIT, con su licencia en el encabezado).",
    ],
    notes=[
        "Código fuente original en el commit exacto: https://github.com/pmotschmann/Evolve/tree/3436358dcd03d9f9e071d51ea071e0a78c0322e4",
        "Los links a Patreon y PayPal del autor quedan como en el original (pendiente de que el dueño del hub los apruebe).",
    ],
)
