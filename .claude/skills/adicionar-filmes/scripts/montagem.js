// Partes usadas por adicionar.js e atualizar_ranking.js: monta o HTML e o baixar_imagens.sh a partir dos dados
const fs = require('fs');
const path = require('path');

const LISTAS = ['filmes', 'series'];

function parar(mensagem) {
  console.error(`Nada foi alterado. ${mensagem}`);
  process.exit(1);
}

/* ===== Montagem dos arquivos a partir dos dados ===== */
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const nota = (x) => (x.nota === null ? 'Sem nota' : `★ ${x.nota.toFixed(1).replace('.', ',')}`);
const info = (x) =>
  [x.ano || x.anos || x.lancamento, x.duracao || x.tipo, x.classificacao_indicativa?.replace('-', '\u2011')]
    .filter(Boolean).map(esc).join(' · ');

const cartao = (x) => `        <a class="cartao" href="${esc(x.url)}">
          <div class="foto">
            <img class="poster" src="${x.arquivo_imagem}" alt="Pôster de ${esc(x.titulo)}" loading="lazy">
            <h3>${x.posicao}. ${esc(x.titulo)}</h3>
            <p>${info(x)}</p>
            <p class="nota">${nota(x)}</p>
          </div>
        </a>`;

// Os 5 primeiros filmes, em leque no topo da página. O script.js lê os data-* para trocar o filme em destaque
const valor = (x) => (x.nota === null ? 'Sem nota' : nota(x).slice(2));
const site = (x) => (x.url.includes('themoviedb.org') ? 'TMDB' : 'IMDb');
const votos = (x) => `Nota no ${site(x)}${x.votos ? `, com ${esc(x.votos)} votos` : ''}`;
const fotoLeque = (x) => `        <button class="foto-leque" type="button" aria-label="Mostrar ${esc(x.titulo)}"
          data-titulo="${esc(x.titulo)}" data-info="${info(x)}" data-nota="${valor(x)}" data-votos="${votos(x)}"
          data-url="${esc(x.url)}" data-trailer="${esc(x.trailer || '')}">
          <img class="poster" src="${x.arquivo_imagem}" alt="">
          <span>${x.posicao}º</span>
        </button>`;

const destaque = (filmes) => {
  const x = filmes[0];
  return `<section class="destaque">
      <div class="destaque-texto">
        <p class="lugar">1º lugar entre os filmes</p>
        <h2>${esc(x.titulo)}</h2>
        <p class="info">${info(x)}</p>
        <div class="botoes">
          <button class="botao ver-trailer" type="button" hidden>▶ Ver trailer</button>
          <a href="${esc(x.url)}" class="botao ver-imdb">Ver no ${site(x)}</a>
        </div>
      </div>
      <div class="leque">
${filmes.slice(0, 5).map(fotoLeque).join('\n')}
      </div>
      <div class="destaque-nota">
        <p class="numero">${valor(x)}</p>
        <p class="votos">${votos(x)}</p>
      </div>
    </section>`;
};

// Imagem larga que se abre ao rolar; só existe se o 1º filme tiver banner
const cena = (x) => `<!-- cena -->${x.banner ? `
      <div class="cena">
        <img src="${esc(x.banner)}" alt="Cena de ${esc(x.titulo)}" loading="lazy">
      </div>` : ''}
      <!-- /cena -->`;

// Troca o que está entre dois trechos; "desde" diz a partir de onde procurar
function trocar(texto, desde, inicio, fim, novo, arquivo) {
  const base = texto.indexOf(desde);
  const i = base < 0 ? -1 : texto.indexOf(inicio, base);
  const f = i < 0 ? -1 : texto.indexOf(fim, i + inicio.length);
  if (f < 0) parar(`Não achei "${desde}" com o formato esperado em ${arquivo}.`);
  return texto.slice(0, i) + novo + texto.slice(f + fim.length);
}

// O TMDB e o IMDb exigem estes avisos de quem usa os dados deles
const fonte = (dados) => (dados.fonte.startsWith('TMDB') ? 'TMDB' : 'IMDb');
const data = (dados) => dados.coletado_em.split('-').reverse().join('/');
const credito = (dados) => (fonte(dados) === 'TMDB'
  ? `<p>Dados e pôsteres: TMDB. Notas e votos: IMDb. Atualizado em ${data(dados)}. Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB. Information courtesy of IMDb (https://www.imdb.com). Used with permission.</p>`
  : `<p>Dados e pôsteres: IMDb, ${data(dados)}</p>`);

function montarHtml(html, dados) {
  html = trocar(html, '<div class="rodape-base">', '<p>Dados e pôsteres:', '</p>', credito(dados), 'index.html');
  html = trocar(html, '<section class="destaque">', '<section class="destaque">', '</section>', destaque(dados.filmes), 'index.html');
  html = trocar(html, '<!-- cena -->', '<!-- cena -->', '<!-- /cena -->', cena(dados.filmes[0]), 'index.html');
  // O 1º filme já aparece na frente do leque
  for (const [id, itens] of [['filmes', dados.filmes.slice(1)], ['series', dados.series]]) {
    const abre = '<div class="cartoes">\n';
    const fecha = '\n      </div>';
    html = trocar(html, `id="${id}"`, abre, fecha, abre + itens.map(cartao).join('\n\n') + fecha, 'index.html');
  }
  return html;
}

function montarSh(sh, dados) {
  const linhas = LISTAS.flatMap((l) => dados[l]).filter((x) => x.poster_url).map((x) => `  "${x.arquivo_imagem}|${x.poster_url}"\n`);
  sh = trocar(sh, 'IMAGENS=(\n', 'IMAGENS=(\n', '\n)\n', `IMAGENS=(\n${linhas.join('')})\n`, 'baixar_imagens.sh');
  sh = trocar(sh, '# Baixa os pôsteres', 'mais populares do ', ').', `mais populares do ${fonte(dados)} (${data(dados)}).`, 'baixar_imagens.sh');
  return sh.replace(/dos \d+ filmes e \d+ séries/, `dos ${dados.filmes.length} filmes e ${dados.series.length} séries`);
}

// Mantém notas como 8.0, no formato que o arquivo já usa
const montarJson = (dados) => JSON.stringify(dados, null, 2).replace(/("nota": \d+)(,?)$/gm, '$1.0$2');

/* ===== Leitura e gravação dos três arquivos ===== */
function lerJson(arquivo) {
  try { return JSON.parse(fs.readFileSync(arquivo, 'utf8').replace(/^\uFEFF/, '')); }
  catch (e) { return parar(`Não consegui ler ${arquivo}: ${e.message}`); }
}

// Trabalha com quebras \n e devolve cada arquivo com a quebra que ele já usava
const ler = (a) => { const t = fs.readFileSync(a, 'utf8'); return { texto: t.replace(/\r\n/g, '\n'), crlf: t.includes('\r\n') }; };

function abrir() {
  for (const a of ['dados_imdb.json', 'index.html', 'baixar_imagens.sh']) {
    if (!fs.existsSync(a)) parar(`Não achei ${a}. Rode o comando na pasta do projeto.`);
  }
  const dados = lerJson('dados_imdb.json');
  const html = ler('index.html');
  const sh = ler('baixar_imagens.sh');
  const json = ler('dados_imdb.json');

  // Se os arquivos já não batem com o JSON, alguém editou à mão: gravar apagaria a edição
  const diferentes = [];
  if (montarHtml(html.texto, dados) !== html.texto) diferentes.push('index.html');
  if (montarSh(sh.texto, dados) !== sh.texto) diferentes.push('baixar_imagens.sh');
  if (diferentes.length) parar(`${diferentes.join(' e ')} não bate com dados_imdb.json. Provavelmente houve uma edição à mão, que seria perdida.`);
  return { dados, html, sh, json };
}

// "imagens" é uma lista de [caminho, bytes]. Monta tudo antes de gravar o primeiro arquivo
function gravar({ html, sh, json }, dados, imagens) {
  const saidas = [
    ['dados_imdb.json', montarJson(dados) + (json.texto.endsWith('\n') ? '\n' : ''), json.crlf],
    ['index.html', montarHtml(html.texto, dados), html.crlf],
    ['baixar_imagens.sh', montarSh(sh.texto, dados), sh.crlf],
  ];
  for (const [arquivo, bytes] of imagens) {
    fs.mkdirSync(path.dirname(arquivo), { recursive: true });
    fs.writeFileSync(arquivo, bytes);
  }
  for (const [arquivo, texto, crlf] of saidas) fs.writeFileSync(arquivo, crlf ? texto.replace(/\n/g, '\r\n') : texto);
}

module.exports = { LISTAS, parar, lerJson, abrir, gravar };
