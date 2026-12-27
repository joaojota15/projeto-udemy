// Adiciona filmes ou séries ao CinePipoca, mudando juntos o JSON, o HTML, o baixar_imagens.sh e as imagens.
// Uso, na pasta do projeto:  node adicionar.js novo.json   |   node adicionar.js --verificar
const fs = require('fs');
const path = require('path');
const { LISTAS, parar, lerJson, abrir, gravar } = require('./montagem');

const LARGURA = 600; // a mesma do baixar_imagens.sh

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
  const arquivos = abrir();
  const { dados } = arquivos;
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

  gravar(arquivos, dados, novos.map(({ item }, i) => [item.arquivo_imagem, imagens[i]]));

  for (const { item, lista } of novos) console.log(`Adicionado em ${lista}, posição ${item.posicao}: ${item.titulo} (${item.arquivo_imagem})`);
  console.log(`Agora são ${dados.filmes.length} filmes e ${dados.series.length} séries.`);
})();
