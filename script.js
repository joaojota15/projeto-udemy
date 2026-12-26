// Quem configurou o computador para menos animações não vê os efeitos
const menosMovimento = window.matchMedia('(prefers-reduced-motion: reduce)');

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
      // Anima o pôster e o texto, não o cartão: mover o cartão atrapalharia a rolagem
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
      [{ boxShadow: '0 0 0 0 #ffc145cc' }, { boxShadow: '0 0 0 18px #ffc14500' }],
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

// O pôster inclina acompanhando a posição do mouse
document.querySelectorAll('.cartao').forEach((cartao) => {
  const poster = cartao.querySelector('.poster');
  const inclinacao = 10; // em graus

  cartao.addEventListener('pointermove', (evento) => {
    if (evento.pointerType !== 'mouse') return;
    const area = cartao.getBoundingClientRect();
    const x = (evento.clientX - area.left) / area.width - 0.5; // -0.5 (esquerda) a 0.5 (direita)
    const y = (evento.clientY - area.top) / area.height - 0.5;
    poster.style.setProperty('--girar-x', `${-y * inclinacao}deg`);
    poster.style.setProperty('--girar-y', `${x * inclinacao}deg`);
  });
});
