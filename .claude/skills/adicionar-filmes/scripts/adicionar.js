// Adiciona filmes ou séries ao CinePipoca, mudando juntos o JSON, o HTML, o baixar_imagens.sh e as imagens.
// Uso, na pasta do projeto:  node adicionar.js novo.json   |   node adicionar.js --verificar
const fs = require('fs');
const path = require('path');

const LARGURA = 600; // a mesma do baixar_imagens.sh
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
const votos = (x) => (x.votos ? `Nota no IMDb, com ${esc(x.votos)} votos` : 'Nota no IMDb');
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
          <a href="${esc(x.url)}" class="botao ver-imdb">Ver no IMDb</a>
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

function montarHtml(html, dados) {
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
  return sh.replace(/dos \d+ filmes e \d+ séries/, `dos ${dados.filmes.length} filmes e ${dados.series.length} séries`);
}

// Mantém notas como 8.0, no formato que o arquivo já usa
const montarJson = (dados) => JSON.stringify(dados, null, 2).replace(/("nota": \d+)(,?)$/gm, '$1.0$2');

/* ===== Conferência dos dados novos ===== */
function preparar(x, dados) {
  const nome = x.titulo || 'título sem nome';
  const erro = (m) => parar(`${nome}: ${m}`);
  const lista = x.tipo_lista;
  if (!LISTAS.includes(lista)) erro('"tipo_lista" precisa ser "filmes" ou "series".');
  if (typeof x.titulo !== 'string' || !x.titulo.trim()) erro('falta o "titulo".');
  if (!/^tt\d{7,}$/.test(x.imdb_id || '')) erro('"imdb_id" precisa ser como tt0816692.');
  const repetido = LISTAS.flatMap((l) => dados[l]).find((y) => y.imdb_id === x.imdb_id);
  if (repetido) erro(`já está no site, na posição ${repetido.posicao}.`);

  const n = x.nota ?? null;
  if (n !== null && (typeof n !== 'number' || n < 0 || n > 10)) erro('"nota" precisa ser um número de 0 a 10 ou null.');
  if (lista === 'filmes' && !x.ano && !x.lancamento) erro('falta "ano" ou "lancamento".');
  if (lista === 'series' && (!x.anos || !x.tipo)) erro('faltam "anos" e "tipo".');
  for (const c of ['ano', 'anos', 'lancamento', 'duracao', 'tipo', 'classificacao_indicativa', 'votos']) {
    if (x[c] != null && typeof x[c] !== 'string') erro(`"${c}" precisa ser texto entre aspas ou null.`);
  }

  const total = dados[lista].length;
  const posicao = x.posicao ?? total + 1;
  if (!Number.isInteger(posicao) || posicao < 1 || posicao > total + 1) erro(`"posicao" precisa ser de 1 a ${total + 1}.`);

  if (!x.poster_url === !x.imagem_local) erro('informe "poster_url" ou "imagem_local" (só um dos dois).');
  let posterUrl = null;
  let extensao = '.jpg';
  if (x.poster_url) {
    // Tira o corte ou tamanho da URL: ..._V1_QL75_UX190_.jpg vira ..._V1_.jpg
    posterUrl = x.poster_url.replace(/\._V1_.*\.jpg$/, '._V1_.jpg');
    if (!/^https:\/\/m\.media-amazon\.com\/images\/M\/[\w@.,\-]+\._V1_\.jpg$/.test(posterUrl)) {
      erro('"poster_url" precisa ser uma imagem JPG do IMDb (https://m.media-amazon.com/images/M/..._V1_.jpg). Para outra imagem, salve no computador e use "imagem_local".');
    }
  } else {
    extensao = path.extname(x.imagem_local).toLowerCase().replace('.jpeg', '.jpg');
    if (!['.jpg', '.png', '.webp'].includes(extensao)) erro('a imagem precisa ser JPG, PNG ou WebP.');
    if (!fs.existsSync(x.imagem_local)) erro(`não achei a imagem ${x.imagem_local}.`);
  }

  if (x.banner && !(/^imagens\/banners\/[\w.-]+$/.test(x.banner) && fs.existsSync(x.banner))) erro('"banner" precisa ser uma imagem que já esteja em imagens/banners/.');

  // Aceita o link do YouTube ou só o código do vídeo
  const trailer = x.trailer ? String(x.trailer).match(/^(?:https:\/\/(?:www\.youtube\.com\/watch\?v=|youtu\.be\/))?([\w-]{11})(?:[?&].*)?$/)?.[1] : null;
  if (x.trailer && !trailer) erro('"trailer" precisa ser um link de vídeo do YouTube.');

  const slug = x.titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || x.imdb_id;
  const arquivo = `imagens/${lista}/${String(posicao).padStart(2, '0')}_${slug}${extensao}`;
  if (fs.existsSync(arquivo) || LISTAS.some((l) => dados[l].some((y) => y.arquivo_imagem === arquivo))) erro(`a imagem ${arquivo} já existe.`);

  const proprios = lista === 'filmes'
    ? { ano: x.ano ?? null, lancamento: x.lancamento ?? null, duracao: x.duracao ?? null }
    : { anos: x.anos, tipo: x.tipo };
  const item = {
    posicao, imdb_id: x.imdb_id, titulo: x.titulo.trim(), ...proprios,
    classificacao_indicativa: x.classificacao_indicativa ?? null, nota: n, votos: x.votos ?? null,
    url: `https://www.imdb.com/pt/title/${x.imdb_id}/`, poster_url: posterUrl, arquivo_imagem: arquivo,
    ...(x.banner && { banner: x.banner }),
    ...(trailer && { trailer }),
  };
  dados[lista].splice(posicao - 1, 0, item);
  dados[lista].forEach((y, i) => { y.posicao = i + 1; });
  return { item, lista, local: x.imagem_local };
}

async function obterImagem({ item, local }) {
  let bytes;
  try {
    if (local) {
      bytes = fs.readFileSync(local);
    } else {
      const r = await fetch(item.poster_url.replace('._V1_.jpg', `._V1_UX${LARGURA}_.jpg`), {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', Referer: 'https://www.imdb.com/' },
        signal: AbortSignal.timeout(30000),
      });
      if (!r.ok) throw new Error(`o servidor respondeu ${r.status}`);
      bytes = Buffer.from(await r.arrayBuffer());
    }
  } catch (e) {
    parar(`${item.titulo}: não consegui obter o pôster (${e.message}).`);
  }
  const formato = bytes.subarray(0, 3).toString('hex') === 'ffd8ff' ? '.jpg'
    : bytes.subarray(1, 4).toString() === 'PNG' ? '.png'
    : bytes.subarray(8, 12).toString() === 'WEBP' ? '.webp' : null;
  if (formato !== path.extname(item.arquivo_imagem)) parar(`${item.titulo}: o conteúdo do pôster não é uma imagem ${path.extname(item.arquivo_imagem)} válida.`);
  return bytes;
}

/* ===== Execução ===== */
(async () => {
  const entrada = process.argv[2];
  if (!entrada) parar('Informe o arquivo JSON com os dados do título, ou --verificar.');
  for (const a of ['dados_imdb.json', 'index.html', 'baixar_imagens.sh']) {
    if (!fs.existsSync(a)) parar(`Não achei ${a}. Rode o comando na pasta do projeto.`);
  }

  const lerJson = (arquivo) => {
    try { return JSON.parse(fs.readFileSync(arquivo, 'utf8').replace(/^\uFEFF/, '')); }
    catch (e) { return parar(`Não consegui ler ${arquivo}: ${e.message}`); }
  };
  const dados = lerJson('dados_imdb.json');
  // Trabalha com quebras \n e devolve cada arquivo com a quebra que ele já usava
  const ler = (a) => { const t = fs.readFileSync(a, 'utf8'); return { texto: t.replace(/\r\n/g, '\n'), crlf: t.includes('\r\n') }; };
  const html = ler('index.html');
  const sh = ler('baixar_imagens.sh');
  const json = ler('dados_imdb.json');

  // Se os arquivos já não batem com o JSON, alguém editou à mão: gravar apagaria a edição
  const diferentes = [];
  if (montarHtml(html.texto, dados) !== html.texto) diferentes.push('index.html');
  if (montarSh(sh.texto, dados) !== sh.texto) diferentes.push('baixar_imagens.sh');
  if (diferentes.length) parar(`${diferentes.join(' e ')} não bate com dados_imdb.json. Provavelmente houve uma edição à mão, que seria perdida.`);
  if (entrada === '--verificar') {
    const faltando = LISTAS.flatMap((l) => dados[l]).filter((x) => !fs.existsSync(x.arquivo_imagem)).map((x) => x.arquivo_imagem);
    faltando.push(...LISTAS.flatMap((l) => dados[l]).filter((x) => x.banner && !fs.existsSync(x.banner)).map((x) => x.banner));
    if (faltando.length) parar(`Faltam imagens: ${faltando.join(', ')}`);
    console.log(`Tudo certo: ${dados.filmes.length} filmes e ${dados.series.length} séries.`);
    return;
  }

  const lidos = lerJson(entrada);
  const novos = (Array.isArray(lidos) ? lidos : [lidos]).map((x) => preparar(x, dados));
  if (!novos.length) parar('O arquivo não tem nenhum título.');
  const imagens = await Promise.all(novos.map(obterImagem));

  const saidas = [
    ['dados_imdb.json', montarJson(dados) + (json.texto.endsWith('\n') ? '\n' : ''), json.crlf],
    ['index.html', montarHtml(html.texto, dados), html.crlf],
    ['baixar_imagens.sh', montarSh(sh.texto, dados), sh.crlf],
  ];
  novos.forEach(({ item }, i) => {
    fs.mkdirSync(path.dirname(item.arquivo_imagem), { recursive: true });
    fs.writeFileSync(item.arquivo_imagem, imagens[i]);
  });
  for (const [arquivo, texto, crlf] of saidas) fs.writeFileSync(arquivo, crlf ? texto.replace(/\n/g, '\r\n') : texto);

  for (const { item, lista } of novos) console.log(`Adicionado em ${lista}, posição ${item.posicao}: ${item.titulo} (${item.arquivo_imagem})`);
  console.log(`Agora são ${dados.filmes.length} filmes e ${dados.series.length} séries.`);
})();
