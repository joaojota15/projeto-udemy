// Quem configurou o computador para menos animações não vê os efeitos
const menosMovimento = window.matchMedia('(prefers-reduced-motion: reduce)');

/* ===== Textos e entrada das seções ===== */
// Separa um texto em <span>s, para cada parte entrar em um momento diferente
function separar(elemento, divisor) {
  let i = 0;
  const textos = [];
  const busca = document.createTreeWalker(elemento, NodeFilter.SHOW_TEXT);
  while (busca.nextNode()) textos.push(busca.currentNode);

  textos.forEach((texto) => {
    const partes = texto.data.split(divisor).filter(Boolean).map((parte) => {
      if (!parte.trim()) return parte; // os espaços continuam soltos, para a linha poder quebrar
      const span = document.createElement('span');
      span.textContent = parte;
      span.style.setProperty('--i', i++);
      return span;
    });
    texto.replaceWith(...partes);
  });
  elemento.classList.add('pronto');
}

if (!menosMovimento.matches) {
  document.querySelectorAll('.palavras').forEach((titulo) => separar(titulo, /(\s+)/));

  const letreiro = document.querySelector('.abertura .letreiro');
  letreiro.setAttribute('aria-label', letreiro.textContent); // o leitor de tela lê o nome inteiro
  separar(letreiro, '');

  const observador = new IntersectionObserver((itens) => {
    itens.forEach((item) => {
      if (!item.isIntersecting) return;
      item.target.classList.add('visivel');
      observador.unobserve(item.target);
    });
  }, { rootMargin: '0px 0px -12% 0px' });
  // O manuscrito começa recortado, e o navegador o consideraria fora da tela: observa o bloco em volta
  document.querySelectorAll('.palavras, .revelar').forEach((e) => observador.observe(e));

  const observadorManuscrito = new IntersectionObserver((itens) => {
    itens.forEach((item) => {
      if (item.isIntersecting) item.target.querySelector('.manuscrito').classList.add('visivel');
    });
  }, { threshold: 0.4 });
  document.querySelectorAll('.titulo, .rodape-topo').forEach((e) => observadorManuscrito.observe(e));
}

// Faixa: usa os títulos dos cartões, sem o número, repetidos duas vezes para não ter emenda
const trilho = document.querySelector('.trilho');
const titulos = [...document.querySelectorAll('.cartao h3')].map((h3) => h3.textContent.replace(/^\d+\. /, ''));
[...titulos, ...titulos].forEach((titulo) => {
  const span = document.createElement('span');
  span.textContent = titulo;
  trilho.append(span);
});

/* ===== Topo: leque de filmes e trailers ===== */
const abertura = document.querySelector('.abertura');
const destaque = document.querySelector('.destaque');
const fundo = document.querySelector('.fundo');
const cinema = document.querySelector('.cinema');
const fotos = [...document.querySelectorAll('.foto-leque')];
// Aberta direto do computador (file://), a página não pode exibir o YouTube:
// o fundo fica com o pôster, e o botão abre o trailer em outra aba
const naInternet = location.protocol.startsWith('http');
const trailerNoFundo = naInternet && !menosMovimento.matches && !navigator.connection?.saveData;
let atual = 0;
let esperaTrailer;
let avisoTrailer;
let limiteEspera;

function criarVideo(opcoes) {
  const quadro = document.createElement('iframe');
  quadro.src = `https://www.youtube-nocookie.com/embed/${fotos[atual].dataset.trailer}?${new URLSearchParams(opcoes)}`;
  quadro.title = `Trailer de ${fotos[atual].dataset.titulo}`;
  quadro.allow = 'autoplay; encrypted-media; fullscreen';
  quadro.referrerPolicy = 'strict-origin-when-cross-origin'; // o YouTube exige saber qual site exibe o vídeo
  return quadro;
}

function limparFundo() {
  clearTimeout(esperaTrailer);
  clearInterval(avisoTrailer);
  clearTimeout(limiteEspera);
  fundo.classList.remove('tocando');
  abertura.classList.remove('esperando');
  fundo.replaceChildren();
}

function trocarFundo() {
  limparFundo();
  fundo.style.setProperty('--poster', `url("${fotos[atual].querySelector('img').src}")`);
  const { trailer } = fotos[atual].dataset;
  if (!trailer || !trailerNoFundo || cinema.open || abertura.classList.contains('longe')) return;

  // O YouTube pode passar um anúncio antes. O tempo do filme só começa a contar com o trailer,
  // ou depois de 25 segundos, se ele não vier
  abertura.classList.add('esperando');
  limiteEspera = setTimeout(() => abertura.classList.remove('esperando'), 25000);

  // Espera um pouco, para não carregar vários vídeos se a pessoa passar rápido pelas fotos
  esperaTrailer = setTimeout(() => {
    const quadro = criarVideo({
      autoplay: 1, mute: 1, controls: 0, playsinline: 1, rel: 0, iv_load_policy: 3, disablekb: 1,
      start: 12, // pula as vinhetas do começo
      loop: 1, playlist: trailer, enablejsapi: 1, origin: location.origin,
    });
    quadro.tabIndex = -1;
    fundo.append(quadro);
    // Pede ao YouTube para avisar o que acontece com o vídeo. Repete até ele responder,
    // porque o pedido se perde se o player ainda não estiver pronto
    avisoTrailer = setInterval(() => quadro.contentWindow.postMessage('{"event":"listening","id":1}', '*'), 250);
  }, 700);
}

// O vídeo só aparece quando começa a tocar de verdade (estado 1)
window.addEventListener('message', (evento) => {
  const quadro = fundo.querySelector('iframe');
  if (!quadro || evento.source !== quadro.contentWindow || typeof evento.data !== 'string') return;
  clearInterval(avisoTrailer);
  if (JSON.parse(evento.data).info?.playerState !== 1) return;
  setTimeout(() => {
    if (!quadro.isConnected) return;
    fundo.classList.add('tocando');
    abertura.classList.remove('esperando');
  }, 400);
});

// Põe cada foto no seu lugar do leque; o desvio (de -1 a 1) é usado enquanto o dedo arrasta
function posicionarFotos(desvio = 0) {
  const total = fotos.length;
  const metade = Math.floor(total / 2);
  fotos.forEach((foto, i) => {
    const lugar = ((i - atual + total + metade) % total) - metade;
    foto.style.setProperty('--p', lugar + desvio);
    foto.style.setProperty('--d', Math.abs(lugar + desvio));
    foto.classList.toggle('frente', lugar === 0);
  });
}

// Traz um filme para a frente do leque e mostra os dados dele
function mostrarFilme(novo) {
  atual = (novo + fotos.length) % fotos.length;
  posicionarFotos();

  const filme = fotos[atual].dataset;
  destaque.querySelector('.lugar').textContent = `${atual + 1}º lugar entre os filmes`;
  destaque.querySelector('h2').textContent = filme.titulo;
  destaque.querySelector('.info').textContent = filme.info;
  destaque.querySelector('.numero').textContent = filme.nota;
  destaque.querySelector('.votos').textContent = filme.votos;
  destaque.querySelector('.ver-imdb').href = filme.url;
  destaque.querySelector('.ver-trailer').hidden = !filme.trailer;
  trocarFundo();
}

function trocarFilme(novo) {
  mostrarFilme(novo);
  if (menosMovimento.matches) return;
  destaque.querySelectorAll('.destaque-texto > *, .destaque-nota > *').forEach((parte, i) => {
    parte.animate(
      [{ opacity: 0, translate: '0 16px' }, { opacity: 1, translate: '0 0' }],
      { duration: 600, delay: i * 50, easing: 'ease-out', fill: 'backwards' }
    );
  });
}

fotos.forEach((foto, i) => foto.addEventListener('click', () => { if (i !== atual) trocarFilme(i); }));

// Deslizar com o dedo: para a esquerda vem o próximo filme, para a direita volta.
// O movimento para cima e para baixo continua rolando a página (touch-action no CSS)
const leque = destaque.querySelector('.leque');
let toque = null;
let deslizou = false;

leque.addEventListener('pointerdown', (evento) => {
  deslizou = false;
  if (evento.pointerType === 'mouse' || !evento.isPrimary) return;
  toque = { id: evento.pointerId, x: evento.clientX, distancia: 0 };
});

window.addEventListener('pointermove', (evento) => {
  if (evento.pointerId !== toque?.id) return;
  toque.distancia = evento.clientX - toque.x;
  if (Math.abs(toque.distancia) > 8) deslizou = true;
  if (!deslizou) return;
  leque.classList.add('arrastando');
  const passo = fotos[0].offsetWidth * 0.8; // quanto o dedo anda para trocar uma foto inteira
  posicionarFotos(Math.max(-1, Math.min(1, toque.distancia / passo)));
});

function soltar(evento) {
  if (evento.pointerId !== toque?.id) return;
  const { distancia } = toque;
  toque = null;
  leque.classList.remove('arrastando');
  if (evento.type === 'pointerup' && Math.abs(distancia) > 20) trocarFilme(atual + (distancia < 0 ? 1 : -1));
  else posicionarFotos(); // movimento curto ou a página rolou: volta ao lugar
}
window.addEventListener('pointerup', soltar);
window.addEventListener('pointercancel', soltar);

// Soltar o dedo depois de deslizar não conta como clique na foto
leque.addEventListener('click', (evento) => {
  if (deslizou) evento.stopPropagation();
  deslizou = false;
}, true);

// A barrinha da foto da frente (no CSS) marca o tempo de cada filme
destaque.addEventListener('animationend', (evento) => {
  if (evento.animationName === 'encher') trocarFilme(atual + 1);
});

destaque.querySelector('.ver-trailer').addEventListener('click', () => {
  if (!naInternet) {
    window.open(`https://www.youtube.com/watch?v=${fotos[atual].dataset.trailer}`, '_blank', 'noopener');
    return;
  }
  const fechar = document.createElement('button');
  fechar.className = 'fechar';
  fechar.type = 'button';
  fechar.textContent = 'Fechar ✕';
  cinema.replaceChildren(fechar, criarVideo({ autoplay: 1, rel: 0 }));
  limparFundo(); // um trailer de cada vez
  cinema.showModal();
});

cinema.addEventListener('click', () => cinema.close()); // no botão ou fora do vídeo
cinema.addEventListener('close', () => {
  cinema.replaceChildren();
  trocarFundo();
});

mostrarFilme(0);

// Com o topo fora da tela, o trailer para e não gasta internet
new IntersectionObserver(([item]) => {
  const mudou = abertura.classList.toggle('longe', !item.isIntersecting) || fundo.childElementCount === 0;
  if (mudou) trocarFundo();
}).observe(abertura);

/* ===== Listas de filmes e séries ===== */
// Paginação das listas de filmes e séries
document.querySelectorAll('.catalogo').forEach((catalogo) => {
  const lista = catalogo.querySelector('.cartoes');
  const anterior = catalogo.querySelector('.anterior');
  const proxima = catalogo.querySelector('.proxima');
  const contador = catalogo.querySelector('.contador');
  let pagina = 0;
  let espera;

  const cartoes = [...lista.children];

  // offsetLeft e offsetWidth não mudam durante as animações, por isso são usados nas contas
  function posicao(cartao) {
    return cartao.offsetLeft - cartoes[0].offsetLeft;
  }

  // Quanto a lista anda para trocar de página: a parte visível mais um espaço entre cartões
  function larguraDaPagina() {
    const estilo = getComputedStyle(lista);
    const bordas = parseFloat(estilo.paddingLeft) + parseFloat(estilo.paddingRight);
    return lista.clientWidth - bordas + parseFloat(estilo.columnGap);
  }

  function larguraTotal() {
    const ultimo = cartoes[cartoes.length - 1];
    return posicao(ultimo) + ultimo.offsetWidth + parseFloat(getComputedStyle(lista).columnGap);
  }

  function totalDePaginas() {
    // O 0.05 evita contar uma página a mais por arredondamento
    return Math.ceil(larguraTotal() / larguraDaPagina() - 0.05);
  }

  // Até onde a lista consegue rolar
  function rolagemMaxima() {
    return Math.max(0, larguraTotal() - larguraDaPagina());
  }

  function atualizar() {
    const total = totalDePaginas();
    contador.textContent = `${pagina + 1} de ${total}`;
    anterior.disabled = pagina === 0;
    proxima.disabled = pagina === total - 1;
  }

  // Os cartões que vão aparecer entram um depois do outro
  function animarEntrada(destino, direcao) {
    if (menosMovimento.matches) return;
    const largura = larguraDaPagina();
    const visivel = (cartao, rolagem) =>
      posicao(cartao) >= rolagem - 2 && posicao(cartao) < rolagem + largura - 2;
    const novos = cartoes.filter((c) => visivel(c, destino) && !visivel(c, lista.scrollLeft));
    if (direcao < 0) novos.reverse(); // voltando, a sequência começa pela direita

    novos.forEach((cartao, i) => {
      // Anima a foto, não o cartão: mover o cartão atrapalharia a rolagem
      [...cartao.children].forEach((parte) => {
        parte.animate(
          [
            { opacity: 0, translate: `${direcao * 80}px 0`, scale: 0.8 },
            { opacity: 1, translate: '0 0', scale: 1 },
          ],
          { duration: 500, delay: 100 + i * 80, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)', fill: 'backwards' }
        );
      });
    });
  }

  // Onda que sai da seta ao clicar
  function animarSeta(seta) {
    if (menosMovimento.matches) return;
    seta.animate(
      [{ boxShadow: '0 0 0 0 #ffc145cc' }, { boxShadow: '0 0 0 14px #ffc14500' }],
      { duration: 500, easing: 'ease-out' }
    );
  }

  function irPara(novaPagina, seta) {
    const direcao = novaPagina > pagina ? 1 : -1;
    pagina = Math.max(0, Math.min(novaPagina, totalDePaginas() - 1));
    const destino = Math.min(pagina * larguraDaPagina(), rolagemMaxima());
    animarSeta(seta);
    animarEntrada(destino, direcao);
    lista.scrollTo({ left: destino }); // o deslize está no CSS (scroll-behavior)
    atualizar();
  }

  // Descobre a página atual quando a pessoa arrasta a lista ou muda o tamanho da tela
  function lerPosicao() {
    const noFim = lista.scrollLeft >= rolagemMaxima() - 2;
    pagina = noFim ? totalDePaginas() - 1 : Math.round(lista.scrollLeft / larguraDaPagina());
    atualizar();
  }

  function aguardarParada() {
    clearTimeout(espera);
    espera = setTimeout(lerPosicao, 150);
  }

  anterior.addEventListener('click', () => irPara(pagina - 1, anterior));
  proxima.addEventListener('click', () => irPara(pagina + 1, proxima));
  // Navegadores antigos não avisam quando a rolagem termina; neles, espera ela parar
  if ('onscrollend' in window) lista.addEventListener('scrollend', lerPosicao);
  else lista.addEventListener('scroll', aguardarParada);
  window.addEventListener('resize', aguardarParada);

  atualizar();
});

// As fotos inclinam acompanhando a posição do mouse
document.querySelectorAll('.cartao').forEach((area) => {
  const foto = area.querySelector('.foto');
  const inclinacao = 10; // em graus

  area.addEventListener('pointermove', (evento) => {
    if (evento.pointerType !== 'mouse') return;
    const caixa = area.getBoundingClientRect();
    const x = (evento.clientX - caixa.left) / caixa.width - 0.5; // -0.5 (esquerda) a 0.5 (direita)
    const y = (evento.clientY - caixa.top) / caixa.height - 0.5;
    foto.style.setProperty('--girar-x', `${-y * inclinacao}deg`);
    foto.style.setProperty('--girar-y', `${x * inclinacao}deg`);
  });

  area.addEventListener('pointerleave', () => {
    foto.style.removeProperty('--girar-x');
    foto.style.removeProperty('--girar-y');
  });
});
