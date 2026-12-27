---
name: adicionar-filmes
description: Adiciona filmes ou séries ao site CinePipoca, atualizando de uma vez o index.html, a imagem do pôster, o dados_imdb.json e o baixar_imagens.sh. Use sempre que a pessoa quiser adicionar, incluir, colocar ou cadastrar um filme ou uma série no site ou no catálogo, mesmo que só mande um título, um link do IMDb ou uma imagem de pôster.
---

# Adicionar filmes e séries

Cada título aparece em quatro lugares: `dados_imdb.json`, `index.html`, `baixar_imagens.sh` e a pasta `imagens/`. O script desta skill muda os quatro juntos. Não edite os cartões à mão: é fácil esquecer um lugar ou errar a numeração.

## 1. Reunir os dados

Descubra se é filme ou série e procure o título no IMDb (busca na web ou o link que a pessoa mandou). Se houver mais de um título com o mesmo nome, como um remake, confirme qual é pelo ano.

- **Não invente dados.** O site mostra nota e votos como sendo do IMDb. O que não for encontrado fica `null`, e a página mostra "Sem nota". Avise a pessoa do que faltou.
- **Pôster:** use a URL da imagem no IMDb (`https://m.media-amazon.com/images/M/...`) ou uma imagem que a pessoa tenha no computador. Sem nenhum dos dois, peça a imagem.
- **Posição:** se a pessoa não disser, deixe sem `posicao`, e o título entra no fim da lista. Com `posicao`, os seguintes descem uma casa. Os 5 primeiros filmes aparecem no leque do topo da página, e o 1º começa na frente.
- **Trailer (só filmes, importante nas posições 1 a 5):** procure o trailer no YouTube, de preferência dublado ou legendado e de um canal oficial (estúdio, distribuidora, Netflix Brasil). Confira o canal em `https://www.youtube.com/oembed?format=json&url=LINK`; se der erro, o vídeo não pode ser exibido no site, então escolha outro. Sem trailer, o fundo mostra o pôster desfocado e o botão "Ver trailer" some.

## 2. Escrever os dados do título

Crie um arquivo JSON na pasta temporária da sessão, fora do projeto. Para vários títulos, use uma lista `[...]`.

Filme:

```json
{
  "tipo_lista": "filmes",
  "posicao": 3,
  "imdb_id": "tt0816692",
  "titulo": "Interestelar",
  "ano": "2014",
  "lancamento": null,
  "duracao": "2h 49m",
  "classificacao_indicativa": "10",
  "nota": 8.7,
  "votos": "2,4 mi",
  "poster_url": "https://m.media-amazon.com/images/M/....jpg",
  "trailer": "https://www.youtube.com/watch?v=..."
}
```

Série: use `"tipo_lista": "series"` e troque `ano`, `lancamento` e `duracao` por:

- `anos`: `"2025–"` se ainda está no ar, `"2017–2026"` se terminou (com o traço `–`)
- `tipo`: `"Série de TV"` ou `"Minissérie de televisão"`

Outros detalhes:

- Imagem do computador: use `"imagem_local": "C:/caminho/poster.jpg"` no lugar de `poster_url` (JPG, PNG ou WebP, de preferência na proporção 2:3).
- Banner (opcional): imagem larga que se abre ao rolar a página, logo abaixo do topo, quando o filme está em 1º lugar. Salve uma versão de 1920px de largura em `imagens/banners/` e use `"banner": "imagens/banners/nome.webp"`. Sem banner, essa imagem não existe; o leque não muda.
- Filme ainda não lançado: `ano` fica `null` e `lancamento` recebe um texto como `"Previsão para 17 de dez. de 2027"`.
- `nota` é número com ponto. `votos` é texto como no IMDb em português: `"235 mil"`, `"1,1 mi"`.

## 3. Rodar o script

Na pasta do projeto:

```bash
node .claude/skills/adicionar-filmes/scripts/adicionar.js caminho/do/arquivo.json
```

Ele confere os dados, baixa ou copia o pôster e só então grava os arquivos. Se algo estiver errado, para sem mudar nada e explica o motivo.

Se avisar que `index.html` ou `baixar_imagens.sh` está diferente do `dados_imdb.json`, alguém editou um deles à mão, e continuar apagaria essa edição. Mostre a diferença à pessoa e acerte os arquivos com ela. Se ela mudou o visual dos cartões de propósito, atualize também a função `cartao` em `scripts/montagem.js`. Para conferir sem adicionar nada, rode com `--verificar`.

## 4. Conferir e avisar

Olhe o pôster baixado para confirmar que é do título certo. Depois diga à pessoa o que entrou, em que posição, quais dados faltaram e que ela precisa apertar `F5` no navegador.

A lista não é cortada em 10: ao adicionar, ela cresce, e as setas do site se ajustam sozinhas. Só remova um título se a pessoa pedir.

O número no nome da imagem (`03_ray_gunn.jpg`) é a posição de quando ela foi adicionada. Não renomeie as imagens antigas quando a ordem mudar, porque os protótipos em `prototipos/` também as usam.
