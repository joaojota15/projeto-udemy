#!/usr/bin/env bash
# Baixa os pôsteres dos 10 filmes e 10 séries mais populares do TMDB (27/12/2026).
# Uso:  bash baixar_imagens.sh        (ou: chmod +x baixar_imagens.sh && ./baixar_imagens.sh)
# Requer: curl
# As imagens vão para imagens/filmes/ e imagens/series/ ao lado deste script.

set -u

# Largura do pôster em pixels. Deixe vazio (LARGURA="") para o tamanho original.
LARGURA="600"

cd "$(dirname "$0")" || exit 1

if ! command -v curl >/dev/null 2>&1; then
  echo "Erro: o curl não está instalado." >&2
  exit 1
fi

IMAGENS=(
  "imagens/filmes/vingadores_doutor_destino_1003596.jpg|https://image.tmdb.org/t/p/w780/aSzeVbyyU65420A1646YfHcf6Zt.jpg"
  "imagens/filmes/duna_parte_tres_1170608.jpg|https://image.tmdb.org/t/p/w780/46qTJvJLtJSZ1rk3QTSOrsGrGz7.jpg"
  "imagens/filmes/ebenezer_e_os_fantasmas_do_natal_1567605.jpg|https://image.tmdb.org/t/p/w780/7MBeM27NNcCYUszjTNYJUycPDhV.jpg"
  "imagens/filmes/as_novas_desventuras_de_cliff_booth_1457866.jpg|https://image.tmdb.org/t/p/w780/yVqtzYkxx8EDEZql4JfBUzCcejq.jpg"
  "imagens/filmes/homem_aranha_um_novo_dia_969681.jpg|https://image.tmdb.org/t/p/w780/x0nvYzQpyJc5pdT9lMnkMuYAg0O.jpg"
  "imagens/filmes/o_anjo_da_liberdade_1562642.jpg|https://image.tmdb.org/t/p/w780/wQHq1gOipeDJ6GJTB3dQWVJMICN.jpg"
  "imagens/filmes/ray_gunn_940009.jpg|https://image.tmdb.org/t/p/w780/zSy4FqG1TLGxOewR8up3nuK7E5g.jpg"
  "imagens/filmes/a_odisseia_1368337.jpg|https://image.tmdb.org/t/p/w780/rKg1iPC0xrmyd9cZYvcil8d9I6W.jpg"
  "imagens/filmes/jumanji_mundo_real_1260649.jpg|https://image.tmdb.org/t/p/w780/AfkMmf0xkazKDgtFjN0mHcW4DYN.jpg"
  "imagens/filmes/club_kid_1585239.jpg|https://image.tmdb.org/t/p/w780/gUJKNL1fYt3p5ZXWqvcqfh6BeyY.jpg"
  "imagens/series/harry_potter_224377.jpg|https://image.tmdb.org/t/p/w780/zctxkkQA74UoISFUlgdiwIHh6ap.jpg"
  "imagens/series/dexter_ressurreicao_259909.jpg|https://image.tmdb.org/t/p/w780/wnQ99OpwyVUxRZbfeqhNE1aab6h.jpg"
  "imagens/series/esref_tek_337372.jpg|https://image.tmdb.org/t/p/w780/g7HLi8pEZR43E7wEXrJiAk8QzHx.jpg"
  "imagens/series/frisco_king_296244.jpg|https://image.tmdb.org/t/p/w780/9wNdTWthGpTZZaOBKlO07pK77pU.jpg"
  "imagens/series/12_12_12_254630.jpg|https://image.tmdb.org/t/p/w780/8q6BvFQuKM1Rud4E9NQDaMGy9EL.jpg"
  "imagens/series/emily_em_paris_82596.jpg|https://image.tmdb.org/t/p/w780/m1IoMBaQaYQPCRIpsH60XXxx7Vl.jpg"
  "imagens/series/o_espetaculo_vai_comecar_256726.jpg|https://image.tmdb.org/t/p/w780/s1GE1D1xccQMhPVfhlCP87CbuQa.jpg"
  "imagens/series/os_assassinatos_de_are_224021.jpg|https://image.tmdb.org/t/p/w780/1TUSNZdN1HWSGDMhjre0y33y1Me.jpg"
  "imagens/series/noturno_292741.jpg|https://image.tmdb.org/t/p/w780/lVoPRl5RXH2U7XJUQJnl3z0au89.jpg"
  "imagens/series/origem_124364.jpg|https://image.tmdb.org/t/p/w780/eK9ZDIq7gPFRJ0GGaWvgrXLZgXX.jpg"
)

ok=0; pulados=0; falhas=0
for item in "${IMAGENS[@]}"; do
  destino="${item%%|*}"
  url="${item#*|}"
  [ -n "$LARGURA" ] && url="${url/._V1_.jpg/._V1_UX${LARGURA}_.jpg}"

  if [ -s "$destino" ]; then
    echo "[já existe] $destino"; pulados=$((pulados+1)); continue
  fi

  mkdir -p "$(dirname "$destino")"
  echo "[baixando]  $destino"
  if curl -fsSL --retry 3 --retry-delay 2 \
       -A "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36" \
       -e "https://www.imdb.com/" \
       -o "$destino" "$url"; then
    ok=$((ok+1))
  else
    echo "   falhou: $url" >&2; rm -f "$destino"; falhas=$((falhas+1))
  fi
  sleep 0.5
done

echo
echo "Concluído: $ok baixadas, $pulados já existiam, $falhas falharam."
