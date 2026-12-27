#!/usr/bin/env bash
# Compila los contratos, los despliega en testnet, anota las direcciones en
# src/lib/stellar/arcade.testnet.json, que es de donde las lee el hub, y abre el
# día.
#
#   scripts/deploy-testnet.sh <identidad> [--reemplazar]
#
# <identidad> es el nombre de una clave guardada en la CLI de Stellar
# (`stellar keys ls`), con fondos de testnet. El script sólo maneja ese nombre:
# la clave la usa la CLI para firmar y no pasa por acá ni sale en pantalla.
#
# --reemplazar hace falta si el archivo ya tiene direcciones: los contratos
# nuevos empiezan vacíos y el hub deja de mostrar las tablas de los anteriores.
set -euo pipefail

falla() {
  echo "Error: $*" >&2
  exit 1
}

identidad=""
reemplazar=no
for opcion in "$@"; do
  case "$opcion" in
    --reemplazar) reemplazar=si ;;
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

if [ "$reemplazar" = no ] && grep -Eq '"arcade": "C[A-Z2-7]{55}"' "$salida"; then
  falla "ya hay contratos desplegados en ${salida#"$raiz"/}. Para cambiarlos por otros: --reemplazar"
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
(cd "$raiz/contracts" && stellar contract build --locked --package rules-2048 \
  && stellar contract build --locked --package arcade)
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

desplegar rules_2048
rules_2048="$direccion" rules_2048_hash="$hash"
desplegar arcade
arcade="$direccion" arcade_hash="$hash"

cat > "$salida.nuevo" <<JSON
{
  "network": "testnet",
  "arcade": "$arcade",
  "rules": { "2048": "$rules_2048" },
  "deployedAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "wasm": { "arcade": "$arcade_hash", "rules-2048": "$rules_2048_hash" }
}
JSON
mv "$salida.nuevo" "$salida"
echo "Direcciones anotadas en ${salida#"$raiz"/}"

# Va después de anotar: si falla, los contratos ya desplegados no se pierden y
# cualquiera puede abrir el día más tarde.
echo "Abriendo el día..."
stellar contract invoke --id "$arcade" --source-account "$identidad" "${red[@]}" \
  --send=yes -- open_day \
  || falla "no se pudo abrir el día. Los contratos quedaron desplegados: falta llamar a open_day en $arcade"

# Un contrato recién desplegado se archiva a los 7 días sin uso. Se estiran a 90
# para que sigan a mano aunque nadie juegue. Si esto falla, el despliegue vale
# igual: con cada partida los contratos se renuevan solos.
for contrato in "$arcade" "$rules_2048"; do
  stellar contract extend --id "$contrato" --ledgers-to-extend 1555200 \
    --source-account "$identidad" "${red[@]}" >/dev/null \
    || echo "Aviso: no se pudo extender la vida de $contrato" >&2
done
for codigo in "$arcade_hash" "$rules_2048_hash"; do
  stellar contract extend --wasm-hash "$codigo" --ledgers-to-extend 1555200 \
    --source-account "$identidad" "${red[@]}" >/dev/null \
    || echo "Aviso: no se pudo extender la vida del código $codigo" >&2
done

cat <<PASOS

Lo que sigue:
  1. git add ${salida#"$raiz"/} && git commit -m "Contratos desplegados en testnet"
  2. Publicar el sitio: un push a main lo despliega. Hasta entonces el hub en vivo
     no conoce estos contratos.
  3. Jugar la primera partida en /es/desafio, verificarla y copiar el hash de la
     transacción.
  4. pnpm verify:run <hash>: la vuelve a jugar acá y la compara con el contrato.
PASOS
