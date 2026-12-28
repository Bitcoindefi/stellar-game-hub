#!/usr/bin/env bash
# Compila los contratos, despliega en testnet los que falten y anota las
# direcciones en src/lib/stellar/arcade.testnet.json, que es de donde las lee el
# hub. Si desplegó `arcade`, abre el día.
#
#   scripts/deploy-testnet.sh <identidad> [--reemplazar-arcade] [--reemplazar-studio]
#
# <identidad> es el nombre de una clave guardada en la CLI de Stellar
# (`stellar keys ls`), con fondos de testnet. El script sólo maneja ese nombre:
# la clave la usa la CLI para firmar y no pasa por acá ni sale en pantalla.
#
# Un contrato que ya tiene dirección en el archivo se deja como está. Cambiarlo
# por otro hay que pedirlo, porque el nuevo empieza vacío:
#   --reemplazar-arcade   despliega de nuevo `arcade` y las reglas de 2048: el hub
#                         deja de mostrar las tablas, rachas y logros de antes.
#   --reemplazar-studio   despliega de nuevo `studio`: los autores pierden sus
#                         nombres, y cualquiera puede quedarse con ellos.
set -euo pipefail

falla() {
  echo "Error: $*" >&2
  exit 1
}

identidad=""
reemplazar_arcade=no
reemplazar_studio=no
for opcion in "$@"; do
  case "$opcion" in
    --reemplazar-arcade) reemplazar_arcade=si ;;
    --reemplazar-studio) reemplazar_studio=si ;;
    -*) falla "no conozco la opción $opcion" ;;
    *) [ -z "$identidad" ] || falla "va una sola identidad"; identidad="$opcion" ;;
  esac
done
[ -n "$identidad" ] || falla "falta el nombre de la identidad: scripts/deploy-testnet.sh <identidad>"

raiz="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
salida="$raiz/src/lib/stellar/arcade.testnet.json"

for programa in stellar cargo git; do
  command -v "$programa" >/dev/null || falla "falta $programa"
done

# La CLI obedece variables de entorno, también las viejas que empiezan con
# SOROBAN_, y le ganan a --network: con una olvidada en la terminal, el despliegue
# iría a otra red. Se sacan todas, menos las que dicen dónde guarda sus archivos.
for variable in $(compgen -e | grep -E '^(STELLAR|SOROBAN)_' | grep -Ev '_HOME$' || true); do
  unset "$variable"
done
# Y la red va escrita en cada llamada, sin pasar por un nombre que la
# configuración de la CLI pueda tener apuntando a otro lado.
passphrase="Test SDF Network ; September 2015"
red=(--rpc-url https://soroban-testnet.stellar.org --network-passphrase "$passphrase")

# Se compara contra la lista de nombres, sin repetir lo que se escribió: si
# alguien pega la clave en lugar del nombre, no tiene que quedar en la pantalla.
identidades="$(stellar keys ls 2>/dev/null)"
grep -Fxq -- "$identidad" <<< "$identidades" \
  || falla "esa identidad no está en \`stellar keys ls\`"

# Lo que ya está anotado: el valor de una clave, si tiene la forma pedida. El
# nombre de un contrato aparece dos veces en el archivo, con su dirección y con
# su huella, y la forma dice cuál es.
anotado() {
  grep -Eo "\"$1\": \"$2\"" "$salida" | head -n 1 | cut -d '"' -f 4 || true
}
direccion_re='C[A-Z2-7]{55}'
huella_re='[0-9a-f]{64}'
arcade="$(anotado arcade "$direccion_re")"
rules_2048="$(anotado 2048 "$direccion_re")"
rules_apagon="$(anotado apagon "$direccion_re")"
studio="$(anotado studio "$direccion_re")"
arcade_hash="$(anotado arcade "$huella_re")"
rules_2048_hash="$(anotado rules-2048 "$huella_re")"
rules_apagon_hash="$(anotado rules-lights-out "$huella_re")"
studio_hash="$(anotado studio "$huella_re")"
fecha="$(anotado deployedAt '[0-9TZ:-]+')"

# `arcade` y las reglas de 2048 van siempre juntos. Las de Apagón, no: `arcade`
# recibe la dirección de las reglas en cada partida y no hay que tocarlo.
falta_arcade="$reemplazar_arcade"
{ [ -n "$arcade" ] && [ -n "$rules_2048" ]; } || falta_arcade=si
falta_apagon=no
[ -n "$rules_apagon" ] || falta_apagon=si
falta_studio="$reemplazar_studio"
[ -n "$studio" ] || falta_studio=si
if [ "$falta_arcade$falta_apagon$falta_studio" = nonono ]; then
  echo "No falta nada: todos los contratos tienen dirección en ${salida#"$raiz"/}."
  exit 0
fi

# Lo que se despliega tiene que poder compararse con un commit del repo.
[ -z "$(git -C "$raiz" status --porcelain -- contracts)" ] \
  || falla "hay cambios sin commitear en contracts/"

contesta="$(stellar network info --output json "${red[@]}" 2>/dev/null || true)"
grep -Fq "\"passphrase\":\"$passphrase\"" <<< "$contesta" \
  || falla "el RPC no contesta, o no es el de testnet. No se desplegó nada"

echo "Cuenta que despliega: $(stellar keys address "$identidad")"
echo "Commit: $(git -C "$raiz" rev-parse HEAD)"

echo "Compilando..."
(
  cd "$raiz/contracts"
  if [ "$falta_arcade" = si ]; then
    stellar contract build --locked --package rules-2048
    stellar contract build --locked --package arcade
  fi
  if [ "$falta_apagon" = si ]; then
    stellar contract build --locked --package rules-lights-out
  fi
  if [ "$falta_studio" = si ]; then
    stellar contract build --locked --package studio
  fi
)
wasm="${CARGO_TARGET_DIR:-$raiz/contracts/target}/wasm32v1-none/release"

huella() {
  stellar contract info hash "$@" 2>/dev/null | grep -Eo '[0-9a-f]{64}' | head -n 1
}

# Despliega un contrato y deja su dirección en $direccion y su huella en $hash.
desplegar() {
  local archivo="$wasm/$1.wasm" en_la_red
  hash="$(huella --wasm "$archivo" || true)"
  [ -n "$hash" ] || falla "no se pudo leer $archivo"
  echo "Desplegando $1 ($hash)..."
  # `contract build` ya lo optimizó: si la CLI lo vuelve a tocar, la huella deja
  # de coincidir con la de quien compile el repo.
  direccion="$(stellar contract deploy --wasm "$archivo" --optimize=false \
    --source-account "$identidad" "${red[@]}" | tail -n 1)"
  [[ "$direccion" =~ ^C[A-Z2-7]{55}$ ]] || falla "la CLI no devolvió la dirección de $1"
  # El nodo que contesta puede venir un ledger o dos atrás del que lo recibió.
  for _ in 1 2 3 4 5; do
    en_la_red="$(huella --id "$direccion" "${red[@]}" || true)"
    [ -z "$en_la_red" ] || break
    sleep 5
  done
  [ "$en_la_red" = "$hash" ] \
    || falla "la huella de $direccion en la red es '${en_la_red:-ninguna}' y no $hash"
  echo "  $direccion"
}

# Un valor del archivo: entre comillas, o null si no hay.
json() {
  if [ -n "$1" ]; then printf '"%s"' "$1"; else printf null; fi
}

anotar() {
  cat > "$salida.nuevo" <<JSON
{
  "network": "testnet",
  "arcade": $(json "$arcade"),
  "rules": { "2048": $(json "$rules_2048"), "apagon": $(json "$rules_apagon") },
  "studio": $(json "$studio"),
  "deployedAt": $(json "$fecha"),
  "wasm": { "arcade": $(json "$arcade_hash"), "rules-2048": $(json "$rules_2048_hash"), "rules-lights-out": $(json "$rules_apagon_hash"), "studio": $(json "$studio_hash") }
}
JSON
  mv "$salida.nuevo" "$salida"
  echo "Anotado en ${salida#"$raiz"/}"
}

# Un contrato recién desplegado se archiva a los 7 días sin uso. Se estiran a 90
# para que sigan a mano aunque nadie los use, y para que ese alquiler no lo
# paguen los jugadores ni los autores. Si esto falla, el despliegue vale igual:
# con el uso los contratos se renuevan solos.
extender() {
  local que
  for que in "--id $1" "--wasm-hash $2"; do
    # Sin comillas a propósito: son dos palabras.
    # shellcheck disable=SC2086
    stellar contract extend $que --ledgers-to-extend 1555200 \
      --source-account "$identidad" "${red[@]}" >/dev/null \
      || echo "Aviso: no se pudo extender la vida de ${que#* }" >&2
  done
}

# Cada parte se termina antes de empezar la otra: si la segunda falla, la primera
# queda completa, y al correr el guion otra vez se despliega sólo lo que faltó.
sin_abrir=no
if [ "$falta_arcade" = si ]; then
  desplegar rules_2048
  nuevas_reglas="$direccion" nuevas_reglas_hash="$hash"
  desplegar arcade
  arcade="$direccion" arcade_hash="$hash"
  rules_2048="$nuevas_reglas" rules_2048_hash="$nuevas_reglas_hash"
  fecha="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  anotar
  extender "$rules_2048" "$rules_2048_hash"
  extender "$arcade" "$arcade_hash"
  echo "Abriendo el día..."
  stellar contract invoke --id "$arcade" --source-account "$identidad" "${red[@]}" \
    --send=yes -- open_day || sin_abrir=si
fi
if [ "$falta_apagon" = si ]; then
  desplegar rules_lights_out
  rules_apagon="$direccion" rules_apagon_hash="$hash"
  fecha="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  anotar
  extender "$rules_apagon" "$rules_apagon_hash"
fi
if [ "$falta_studio" = si ]; then
  desplegar studio
  studio="$direccion" studio_hash="$hash"
  fecha="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  anotar
  extender "$studio" "$studio_hash"
fi
[ "$sin_abrir" = no ] \
  || falla "no se pudo abrir el día. Los contratos quedaron desplegados: falta llamar a open_day en $arcade"

cat <<PASOS

Lo que sigue:
  1. git add ${salida#"$raiz"/} && git commit -m "Contratos desplegados en testnet"
  2. Publicar el sitio: un push a main lo despliega. Hasta entonces el hub en vivo
     no conoce estos contratos.
  3. Si se desplegó arcade o las reglas de un juego: jugar la primera partida en
     /es/desafio o /es/desafio/apagon, verificarla y copiar el hash de la transacción.
  4. pnpm verify:run <hash>: la vuelve a jugar acá y la compara con el contrato.
PASOS
