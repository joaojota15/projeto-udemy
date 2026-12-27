// Compara o site com os 10 filmes e as 10 séries em alta na semana no TMDB, com notas, votos e links do IMDb.
// Uso, na pasta do projeto:  node atualizar_ranking.js   (só mostra)   |   node atualizar_ranking.js --aplicar   (atualiza o site)
// A chave do TMDB fica no arquivo .env, que não vai para o Git.
const fs = require('fs');
const zlib = require('zlib');
const { LISTAS, parar, abrir, gravar } = require('./montagem');

const QUANTOS = 10;
const TIPO = { filmes: 'movie', series: 'tv' };

function lerChave() {
  const texto = fs.existsSync('.env') ? fs.readFileSync('.env', 'utf8') : '';
  const chave = process.env.TMDB_CHAVE || texto.match(/^TMDB_CHAVE=[ \t]*["']?([^\s"']+)/m)?.[1];
  if (!chave) parar('Falta a chave do TMDB. Coloque-a no arquivo .env, depois de TMDB_CHAVE=');
  return chave;
}

async function baixar(url, opcoes) {
  const r = await fetch(url, { ...opcoes, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw Object.assign(new Error(`o servidor respondeu ${r.status}`), { status: r.status });
  return r;
}

// Aceita os dois tipos de chave do TMDB: a curta (v3) e o token longo (v4)
async function tmdb(chave, caminho, extras = {}) {
  const curta = /^[0-9a-f]{32}$/i.test(chave);
  const busca = new URLSearchParams({ language: 'pt-BR', ...extras, ...(curta && { api_key: chave }) });
  try {
    const r = await baixar(`https://api.themoviedb.org/3/${caminho}?${busca}`, curta ? {} : { headers: { Authorization: `Bearer ${chave}` } });
    return await r.json();
  } catch (e) {
    return parar(e.status === 401 ? 'O TMDB recusou a chave. Confira o arquivo .env.' : `Não consegui ler ${caminho} no TMDB (${e.message}).`);
  }
}

// Arquivo oficial do IMDb, renovado todo dia e liberado para uso pessoal e não comercial. Cada linha: código, nota, votos
async function lerNotasImdb() {
  try {
    const r = await baixar('https://datasets.imdbws.com/title.ratings.tsv.gz');
    return '\n' + zlib.gunzipSync(Buffer.from(await r.arrayBuffer())).toString('latin1');
  } catch (e) {
    return parar(`Não consegui ler o arquivo de notas do IMDb (${e.message}).`);
  }
}

function notaImdb(notas, id) {
  const i = id ? notas.indexOf(`\n${id}\t`) : -1;
  if (i < 0) return { nota: null, votos: null };
  const [, valor, votos] = notas.slice(i + 1, notas.indexOf('\n', i + 1)).split('\t');
  return { nota: Number(valor), votos: contar(Number(votos)) };
}

/* ===== Do formato do TMDB para o do site ===== */
const duas = (n) => String(n).padStart(2, '0');
const agora = new Date();
const hoje = `${agora.getFullYear()}-${duas(agora.getMonth() + 1)}-${duas(agora.getDate())}`;
const MESES = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];

function contar(n) {
  if (!n) return null;
  if (n < 1000) return String(n);
  const [valor, nome] = n < 999500 ? [n / 1000, 'mil'] : [n / 1e6, 'mi'];
  return `${(valor < 10 ? Math.round(valor * 10) / 10 : Math.round(valor)).toString().replace('.', ',')} ${nome}`;
}

function camposFilme(d) {
  const [ano, mes, dia] = (d.release_date || '').split('-');
  const lancado = ano && d.release_date <= hoje;
  const minutos = d.runtime || 0;
  const horas = Math.floor(minutos / 60);
  const br = d.release_dates?.results.find((p) => p.iso_3166_1 === 'BR')?.release_dates.find((l) => l.certification);
  return {
    ano: lancado ? ano : null,
    lancamento: lancado ? null : ano ? `Previsão para ${Number(dia)} de ${MESES[mes - 1]} de ${ano}` : 'Sem data de lançamento',
    duracao: minutos ? [horas && `${horas}h`, minutos % 60 && `${minutos % 60}m`].filter(Boolean).join(' ') : null,
    classificacao_indicativa: br?.certification || null,
  };
}

function camposSerie(d) {
  const inicio = d.first_air_date?.slice(0, 4);
  const fim = d.last_air_date?.slice(0, 4) || inicio;
  const terminou = ['Ended', 'Canceled'].includes(d.status);
  return {
    anos: !inicio ? null : !terminou ? `${inicio}–` : fim === inicio ? inicio : `${inicio}–${fim}`,
    tipo: d.type === 'Miniseries' ? 'Minissérie de televisão' : 'Série de TV',
    classificacao_indicativa: d.content_ratings?.results.find((p) => p.iso_3166_1 === 'BR')?.rating || null,
  };
}

// Primeiro os trailers em português, depois os oficiais. Fica o primeiro que o YouTube deixa exibir em outros sites
async function acharTrailer(videos) {
  const peso = (v) => (v.iso_639_1 === 'pt' ? 2 : 0) + (v.official ? 1 : 0);
  const opcoes = (videos?.results || []).filter((v) => v.site === 'YouTube' && v.type === 'Trailer').sort((a, b) => peso(b) - peso(a));
  for (const v of opcoes.slice(0, 5)) {
    try {
      await baixar(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${v.key}`);
      return v.key;
    } catch { /* tenta o próximo */ }
  }
  return null;
}

const acharAntigo = (itens, novo) => itens.find((x) => (x.tmdb_id ? x.tmdb_id === novo.tmdb_id : novo.imdb_id && x.imdb_id === novo.imdb_id));

async function buscarLista(chave, notas, lista, antigos) {
  const tipo = TIPO[lista];
  const { results } = await tmdb(chave, `trending/${tipo}/week`);
  const escolhidos = results.filter((x) => !x.adult && x.poster_path).slice(0, QUANTOS);
  if (escolhidos.length < QUANTOS) parar(`O TMDB devolveu só ${escolhidos.length} títulos em ${lista}.`);

  return Promise.all(escolhidos.map(async ({ id, poster_path }, i) => {
    const d = await tmdb(chave, `${tipo}/${id}`, {
      append_to_response: tipo === 'movie' ? 'release_dates,external_ids,videos' : 'content_ratings,external_ids',
      include_video_language: 'pt,en',
    });
    const poster = d.poster_path || poster_path;
    let titulo = d.title || d.name;
    // Sem tradução, o TMDB devolve o título original, que pode vir em outro alfabeto: usa o título em inglês
    if (!/[\p{Script=Latin}\d]/u.test(titulo)) {
      const en = await tmdb(chave, `${tipo}/${id}`, { language: 'en-US' });
      titulo = en.title || en.name || titulo;
    }
    const imdb = d.external_ids?.imdb_id || null;
    const slug = titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    const item = {
      posicao: i + 1,
      tmdb_id: id,
      imdb_id: imdb,
      titulo,
      ...(tipo === 'movie' ? camposFilme(d) : camposSerie(d)),
      ...notaImdb(notas, imdb),
      url: imdb ? `https://www.imdb.com/pt/title/${imdb}/` : `https://www.themoviedb.org/${tipo}/${id}?language=pt-BR`,
      poster_url: `https://image.tmdb.org/t/p/w780${poster}`,
      arquivo_imagem: `imagens/${lista}/${[slug, id].filter(Boolean).join('_')}.jpg`,
    };
    const antigo = acharAntigo(antigos, item);
    // O nome da imagem não muda se o título mudar de tradução
    if (antigo?.tmdb_id) item.arquivo_imagem = antigo.arquivo_imagem;
    // Trailer e banner escolhidos antes continuam valendo
    const trailer = tipo === 'movie' ? antigo?.trailer || await acharTrailer(d.videos) : null;
    if (trailer) item.trailer = trailer;
    if (antigo?.banner) item.banner = antigo.banner;
    return item;
  }));
}

/* ===== Relatório ===== */
const nota = (x) => (x.nota === null ? 'sem nota' : x.nota.toFixed(1).replace('.', ','));

function comparar(lista, antigos, novos) {
  console.log(`\n${lista === 'filmes' ? 'FILMES' : 'SÉRIES'}`);
  let mudou = false;
  for (const x of novos) {
    const a = acharAntigo(antigos, x);
    const partes = [];
    if (!a) partes.push('ENTROU');
    else {
      if (a.posicao > x.posicao) partes.push(`subiu (era ${a.posicao}º)`);
      if (a.posicao < x.posicao) partes.push(`desceu (era ${a.posicao}º)`);
      if (a.nota !== x.nota) partes.push(`nota ${nota(a)} → ${nota(x)}`);
    }
    if (partes.length) mudou = true;
    console.log(`${String(x.posicao).padStart(2)}. ${x.titulo}: ${partes.join(', ') || 'igual'}`);
  }
  for (const a of antigos.filter((y) => !novos.some((x) => acharAntigo([y], x)))) {
    mudou = true;
    console.log(` -  ${a.titulo}: SAIU (era ${a.posicao}º)`);
  }
  return mudou;
}

async function baixarPoster(item) {
  try {
    const bytes = Buffer.from(await (await baixar(item.poster_url)).arrayBuffer());
    if (bytes.subarray(0, 3).toString('hex') !== 'ffd8ff') throw new Error('o conteúdo não é uma imagem JPG');
    return [item.arquivo_imagem, bytes];
  } catch (e) {
    return parar(`${item.titulo}: não consegui obter o pôster (${e.message}).`);
  }
}

/* ===== Execução ===== */
(async () => {
  const opcao = process.argv[2];
  if (opcao && opcao !== '--aplicar') parar('A única opção é --aplicar.');
  const arquivos = abrir();
  const { dados } = arquivos;
  const chave = lerChave();

  const notas = await lerNotasImdb();
  const [filmes, series] = await Promise.all(LISTAS.map((l) => buscarLista(chave, notas, l, dados[l])));
  const novos = { ...dados, fonte: 'TMDB - em alta na semana (themoviedb.org); notas e votos do IMDb (datasets.imdbws.com)', coletado_em: hoje, filmes, series };
  const mudou = LISTAS.map((l) => comparar(l, dados[l], novos[l])).some(Boolean);
  console.log(mudou ? '\nHá mudanças no ranking ou nas notas.' : '\nRanking e notas continuam iguais.');

  const semTrailer = filmes.slice(0, 5).filter((x) => !x.trailer).map((x) => x.titulo);
  if (semTrailer.length) console.log(`Sem trailer no leque: ${semTrailer.join(', ')}.`);
  const semNota = [...filmes, ...series].filter((x) => x.nota === null).map((x) => x.titulo);
  if (semNota.length) console.log(`Sem nota no IMDb: ${semNota.join(', ')}.`);
  if (opcao !== '--aplicar') return console.log('Nada foi alterado. Para atualizar o site, rode com --aplicar.');

  // Só baixa pôster novo, trocado ou que falta
  const urls = new Map(LISTAS.flatMap((l) => dados[l]).map((x) => [x.arquivo_imagem, x.poster_url]));
  const baixarEstes = [...filmes, ...series].filter((x) => urls.get(x.arquivo_imagem) !== x.poster_url || !fs.existsSync(x.arquivo_imagem));
  gravar(arquivos, novos, await Promise.all(baixarEstes.map(baixarPoster)));
  console.log(`Site atualizado. Pôsteres baixados: ${baixarEstes.length}.`);
})();
