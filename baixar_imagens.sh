#!/usr/bin/env bash
# Baixa os pôsteres dos 10 filmes e 10 séries mais populares do IMDb (25/12/2026).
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
  "imagens/filmes/01_vingadores_doutor_destino.jpg|https://m.media-amazon.com/images/M/MV5BNmM4YTM5NjYtMjNhZi00OGNjLWIxNzUtODRmNWU0NjZkOWQ3XkEyXkFqcGc@._V1_.jpg"
  "imagens/filmes/02_duna_parte_tres.jpg|https://m.media-amazon.com/images/M/MV5BODRiNzNiNzYtZWE0Yy00MWZjLTk3ODAtNGFkYTUzMzcwY2I4XkEyXkFqcGc@._V1_.jpg"
  "imagens/filmes/03_ray_gunn.jpg|https://m.media-amazon.com/images/M/MV5BZWE0OTEzYjUtMTk2OS00Njc2LWJmYmEtMjU0NTRjYjM4YTRkXkEyXkFqcGc@._V1_.jpg"
  "imagens/filmes/04_duna.jpg|https://m.media-amazon.com/images/M/MV5BM2I1ZDY2N2ItY2EwMC00MGQ3LWIwMzgtNTE0ZTMzN2Q2Yzc4XkEyXkFqcGc@._V1_.jpg"
  "imagens/filmes/05_em_nome_de_outro.jpg|https://m.media-amazon.com/images/M/MV5BODg2OWExMmItNzJlNi00ZjJkLTljYmYtMGMyNGM0OWI3NmRmXkEyXkFqcGc@._V1_.jpg"
  "imagens/filmes/06_vingadores_guerras_secretas.jpg|https://m.media-amazon.com/images/M/MV5BODdhYjJiODYtNWE3Yi00NmY3LWI5ZTMtMjYxMWMzYWMyNjYxXkEyXkFqcGc@._V1_.jpg"
  "imagens/filmes/07_duna_parte_dois.jpg|https://m.media-amazon.com/images/M/MV5BNzk5MTE4YTUtNGU2My00MTYxLWE5NGItODk4YWFkOWYyMjA5XkEyXkFqcGc@._V1_.jpg"
  "imagens/filmes/08_dia_ruim.jpg|https://m.media-amazon.com/images/M/MV5BOGJhZjdjYzUtNTk0NS00MDlhLTk5M2QtNjBmODYxMDQ4YWQxXkEyXkFqcGc@._V1_.jpg"
  "imagens/filmes/09_tudo_pode_ser_visto.jpg|https://m.media-amazon.com/images/M/MV5BOTUxMWZjZjYtMjdhZi00MzY1LTg2ZDQtZDhkNGVkZjVkYWJmXkEyXkFqcGc@._V1_.jpg"
  "imagens/filmes/10_missao_resgate_de_natal.jpg|https://m.media-amazon.com/images/M/MV5BZDAxYzFkOTAtMTljNC00ZTIzLWExOTctMzMyMzM1ODNiYzliXkEyXkFqcGc@._V1_.jpg"
  "imagens/series/01_dexter_ressurreicao.jpg|https://m.media-amazon.com/images/M/MV5BYTg1YjE2OTMtNzk4OS00ZDEyLTkxY2UtYzllY2RmNWEzNzQzXkEyXkFqcGc@._V1_.jpg"
  "imagens/series/02_o_assassinato_de_jonbenet_ramsey.jpg|https://m.media-amazon.com/images/M/MV5BZjA4MzZkODgtMGQwMS00ZWJmLWFjOTYtYTFiZTNjODVkZTk0XkEyXkFqcGc@._V1_.jpg"
  "imagens/series/03_black_clover.jpg|https://m.media-amazon.com/images/M/MV5BZmZkZjNhMWMtM2U0Mi00MjdlLTk3NmMtMTMwZjgwOTJmODMzXkEyXkFqcGc@._V1_.jpg"
  "imagens/series/04_frisco_king.jpg|https://m.media-amazon.com/images/M/MV5BYTgzODVmNDYtOTkzYy00YTIwLWJjNmItYjliYTI5N2ZlYWUzXkEyXkFqcGc@._V1_.jpg"
  "imagens/series/05_noturno.jpg|https://m.media-amazon.com/images/M/MV5BZDk1NTMyZDgtMzhlNi00NTBjLTk4MDMtNTkwMjcwODBhNDM5XkEyXkFqcGc@._V1_.jpg"
  "imagens/series/06_only_murders_in_the_building.jpg|https://m.media-amazon.com/images/M/MV5BM2M4NjAzMDYtMTU5MS00MWRlLWFiNDEtNTY3OGE1NzdlYzBhXkEyXkFqcGc@._V1_.jpg"
  "imagens/series/07_origem.jpg|https://m.media-amazon.com/images/M/MV5BN2YwYWZkNmItMThhMy00NmVmLWE4M2EtNTQyZjhiOTFjZjE5XkEyXkFqcGc@._V1_.jpg"
  "imagens/series/08_orgulho_e_preconceito.jpg|https://m.media-amazon.com/images/M/MV5BNjE5NmZhZGUtOTIxMC00NzE0LTg1NDYtMTMxM2ZjMzdiODk5XkEyXkFqcGc@._V1_.jpg"
  "imagens/series/09_tulsa_king.jpg|https://m.media-amazon.com/images/M/MV5BZWQ2ZmFjM2UtZDI3My00ZWJiLWFlZTQtOWI4OGFiMmMzNWZiXkEyXkFqcGc@._V1_.jpg"
  "imagens/series/10_harry_potter.jpg|https://m.media-amazon.com/images/M/MV5BODc5OGRiMDQtNDRjMi00MGI5LWI1MzAtOWQ2YzE2MjRmZTI3XkEyXkFqcGc@._V1_.jpg"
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
