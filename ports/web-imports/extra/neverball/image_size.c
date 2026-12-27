/*
 * Reemplazo de share/base_image.c para compilar mapc, el compilador de niveles
 * de Neverball, sin libpng ni libjpeg. mapc sólo usa image_load() para saber
 * el ancho y el alto de cada textura (size_load() en share/mapclib.c): acá se
 * leen del encabezado del PNG o del JPEG, sin decodificar los píxeles.
 *
 * No se sirve ni se enlaza al juego: es sólo para la herramienta que corre
 * ports/web-imports/neverball_levels.py.
 *
 * Licencia: GPL-2.0-or-later, como mapc.
 */

#include <stdlib.h>
#include <string.h>

#include "base_image.h"
#include "fs.h"

static int png_size(const unsigned char *d, size_t n, int *w, int *h)
{
    static const unsigned char sig[8] = { 0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n' };

    if (n < 24 || memcmp(d, sig, 8) != 0 || memcmp(d + 12, "IHDR", 4) != 0)
        return 0;

    *w = (d[16] << 24) | (d[17] << 16) | (d[18] << 8) | d[19];
    *h = (d[20] << 24) | (d[21] << 16) | (d[22] << 8) | d[23];
    return 1;
}

static int jpg_size(const unsigned char *d, size_t n, int *w, int *h)
{
    size_t i = 2;

    if (n < 4 || d[0] != 0xff || d[1] != 0xd8)
        return 0;

    while (i + 9 < n)
    {
        int m;

        if (d[i] != 0xff)
            return 0;

        m = d[i + 1];

        if (m == 0xff)
        {
            i++;
            continue;
        }

        /* SOF0 a SOF15, menos DHT (c4), JPG (c8) y DAC (cc). */

        if (m >= 0xc0 && m <= 0xcf && m != 0xc4 && m != 0xc8 && m != 0xcc)
        {
            *h = (d[i + 5] << 8) | d[i + 6];
            *w = (d[i + 7] << 8) | d[i + 8];
            return 1;
        }

        i += 2 + ((d[i + 2] << 8) | d[i + 3]);
    }

    return 0;
}

void *image_load(const char *filename, int *width, int *height, int *bytes)
{
    unsigned char *data;
    void *p = NULL;
    int size = 0, w = 0, h = 0;

    if (!(data = fs_load(filename, &size)))
        return NULL;

    if (size > 0 && (png_size(data, size, &w, &h) || jpg_size(data, size, &w, &h)))
    {
        if (width)  *width  = w;
        if (height) *height = h;
        if (bytes)  *bytes  = 0;

        /* mapc sólo mira que no sea NULL y lo libera. */

        p = malloc(1);
    }

    free(data);
    return p;
}
