/**
 * Cena do Brasa Burger Club, adaptada de /estetica/assets/cena-video.js.
 * Desenha o quadro do vídeo correspondente à posição da rolagem.
 */
(() => {
  'use strict';

  const FPS = 30;
  const LIMITE_CANVAS = 2560 * 1.1;
  const clamp = n => Math.min(1, Math.max(0, n));
  const blobs = new Map();
  const enderecoModulo = document.currentScript?.src;
  let bibliotecas;

  function obterBlob(src) {
    if (!blobs.has(src)) {
      blobs.set(src, fetch(src, { priority: 'low' })
        .then(resposta => resposta.ok ? resposta.blob() : null)
        .catch(() => null)
        .then(blob => {
          if (!blob) blobs.delete(src);
          return blob;
        }));
    }
    return blobs.get(src);
  }

  function carregarVendor(nome, global) {
    if (window[global]) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL('vendor/' + nome, enderecoModulo);
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  }

  function garantirBibliotecas() {
    if (!bibliotecas) {
      bibliotecas = carregarVendor('gsap.min.js', 'gsap')
        .then(() => carregarVendor('ScrollTrigger.min.js', 'ScrollTrigger'))
        .then(() => Boolean(window.gsap && window.ScrollTrigger), () => false);
    }
    return bibliotecas;
  }

  /* Variantes ao lado do MP4 H.264, consultadas somente quando listadas no CONFIG. */
  const MODERNOS = [
    { ext: '.av1.mp4', codec: px => px > 2.3e6 ? 'av01.0.12M.10' : 'av01.0.08M.10', hardware: true },
    { ext: '.hevc.mp4', codec: px => px > 2.3e6 ? 'hvc1.1.6.L153.B0' : 'hvc1.1.6.L123.B0', hardware: false }
  ];
  const suporte = new Map();

  function decodificaBem(contentType, width, height, hardware) {
    const chave = `${contentType}|${width}x${height}`;
    if (!suporte.has(chave)) {
      const capacidades = navigator.mediaCapabilities;
      suporte.set(chave, typeof capacidades?.decodingInfo !== 'function'
        ? Promise.resolve(false)
        : capacidades.decodingInfo({ type: 'file', video: { contentType, width, height, bitrate: 4000000, framerate: FPS } })
          .then(info => Boolean(info.supported && info.smooth && (!hardware || info.powerEfficient)))
          .catch(() => false));
    }
    return suporte.get(chave);
  }

  /* existe(src): o arquivo consta em CONFIG.midiaFlow.arquivos (o app passa disponivel()). Variante que não
     consta não é pedida; o arquivo base do CONFIG fica sempre por último, como reserva. */
  async function comVariantes({ src, w, h }, modernos, existe) {
    if (!modernos || !/\.mp4$/i.test(src)) return existe(src) ? [src] : [];
    const base = src.replace(/\.mp4$/i, '');
    const extras = [];
    for (const m of MODERNOS) {
      if (!existe(base + m.ext)) continue;
      if (await decodificaBem(`video/mp4; codecs="${m.codec(w * h)}"`, w, h, m.hardware)) extras.push(base + m.ext);
    }
    return existe(src) ? [...extras, src] : extras;
  }

  /* Imagens: tenta nome.avif, depois nome.webp e por fim o JPG do CONFIG (navegador sem AVIF ou arquivo ausente cai no próximo). */
  function imagensModernas(src, modernos, existe) {
    if (!modernos || !/\.jpe?g$/i.test(src)) return existe(src) ? [src] : [];
    return [src.replace(/\.jpe?g$/i, '.avif'), src.replace(/\.jpe?g$/i, '.webp'), src].filter(existe);
  }

  /* Save-Data ou rede 2G: sem vídeo. O app usa esta mesma função para decidir se fixa a rolagem. */
  function permiteVideo() {
    const rede = navigator.connection;
    return !rede?.saveData && !['slow-2g', '2g'].includes(rede?.effectiveType);
  }

  async function permiteRetratoHD() {
    const rede = navigator.connection?.effectiveType;
    const memoria = navigator.deviceMemory;
    if ((devicePixelRatio || 1) < 2 || (rede && rede !== '4g' && rede !== 'unknown') || (memoria != null && memoria < 4)) {
      return false;
    }
    const capacidades = navigator.mediaCapabilities;
    if (typeof capacidades?.decodingInfo !== 'function') return true;
    try {
      const info = await capacidades.decodingInfo({
        type: 'file',
        video: {
          contentType: 'video/mp4; codecs="avc1.640033"',
          width: 1080,
          height: 1920,
          bitrate: 3000000,
          framerate: FPS
        }
      });
      return info.supported && info.smooth;
    } catch {
      return false;
    }
  }

  function carregarImagem(src, signal, prioritario) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const abortar = () => { img.removeAttribute('src'); terminar(signal.reason); };
      function terminar(erro) {
        img.onload = img.onerror = null;
        signal.removeEventListener('abort', abortar);
        if (erro) reject(erro);
        else resolve(img);
      }
      if (signal.aborted) {
        reject(signal.reason);
        return;
      }
      signal.addEventListener('abort', abortar, { once: true });
      img.decoding = 'async';
      img.fetchPriority = prioritario ? 'high' : 'low';
      img.onload = () => terminar();
      img.onerror = () => terminar(new Error('Pôster indisponível'));
      img.src = src;
    });
  }

  /* onVideo(true): o MP4 decodificou ('loadeddata') e a busca está pronta; o app só então fixa a rolagem.
     onVideo(false): nenhum arquivo decodificou (ou a rede passou a não permitir vídeo); o app mostra o quadro final. */
  function createCena(canvas, { cena, vertical, quadroFinal, disponivel, agendarMidia, onVideo, onFrame }) {
    const ctx = canvas.getContext('2d');
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.className = 'cena-video';
    video.setAttribute('aria-hidden', 'true');

    let carga, url, poster, ultimoQuadro;
    let fontesPendentes = null, baixandoVideo = false;
    let aberturaCarregada = false;
    let videoPronto = false, exibindoVideo = false, descartado = false;
    let progresso = 0, ativo = false, raf = 0;
    const foco = [0, 1].map(i => {
      const valor = cena.foco?.[i];
      return typeof valor === 'number' && Number.isFinite(valor) ? clamp(valor) : .5;
    });
    function desenhar(origem) {
      if (!origem || !ctx) return;
      const w = origem.videoWidth || origem.naturalWidth, h = origem.videoHeight || origem.naturalHeight;
      if (!w || !h) return;
      const { width: cw, height: ch } = canvas;
      const escala = Math.max(cw / w, ch / h), dw = w * escala, dh = h * escala;
      const focoAtual = h > w ? [.5, .78] : foco;
      // Use o mesmo enquadramento do object-position do pôster durante a primeira decodificação.
      const x = (cw - dw) * focoAtual[0];
      const y = (ch - dh) * focoAtual[1];
      ctx.drawImage(origem, x, y, dw, dh);
      onFrame();
    }

    function redesenhar() {
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      desenhar(exibindoVideo ? video : quadroFinal ? ultimoQuadro || poster : poster);
    }

    function liberarVideo() {
      videoPronto = false;
      exibindoVideo = false;
      video.pause();
      if (video.hasAttribute('src')) {
        video.removeAttribute('src');
        video.load();
      }
      if (url) URL.revokeObjectURL(url);
      url = null;
    }

    function decodificar(signal, fonte) {
      return new Promise((resolve, reject) => {
        const ok = () => terminar();
        const erro = () => terminar(new Error('Vídeo indisponível'));
        const abortar = () => terminar(signal.reason);
        const timeout = setTimeout(erro, 12000);
        function terminar(falha) {
          clearTimeout(timeout);
          video.removeEventListener('loadeddata', ok);
          video.removeEventListener('error', erro);
          signal.removeEventListener('abort', abortar);
          if (falha) reject(falha);
          else resolve();
        }
        video.addEventListener('loadeddata', ok, { once: true });
        video.addEventListener('error', erro, { once: true });
        signal.addEventListener('abort', abortar, { once: true });
        video.src = fonte;
        video.load();
      });
    }

    async function carregarQuadro(fontes, signal, prioritario) {
      const opcoes = new Set(fontes.filter(Boolean).flatMap(src => imagensModernas(src, cena.formatosModernos !== false, disponivel)));
      for (const src of opcoes) {
        try {
          return await carregarImagem(src, signal, prioritario);
        } catch {
          if (signal.aborted) return;
        }
      }
    }

    async function fontesRetrato() {
      const hd = cena.videoRetrato, leve = cena.videoRetratoLeve;
      const retratoHD = { src: hd, w: 1080, h: 1920 };
      const retratoLeve = { src: leve, w: 720, h: 1280 };
      if (!hd) return leve ? [retratoLeve] : [];
      if (!leve) return [retratoHD];
      return await permiteRetratoHD() ? [retratoHD, retratoLeve] : [retratoLeve, retratoHD];
    }

    // Ordem de tentativa: para cada arquivo do CONFIG, AV1, HEVC e H.264; depois o próximo arquivo.
    async function expandir(fontes) {
      const modernos = cena.codecsModernos !== false;
      const lista = [];
      for (const fonte of fontes) lista.push(...await comVariantes(fonte, modernos, disponivel));
      return [...new Set(lista.filter(Boolean))];
    }

    async function carregarVideo(signal) {
      if (!fontesPendentes) {
        const horizontal = cena.video ? [{ src: cena.video, w: 1920, h: 1080 }] : [];
        const retratos = await fontesRetrato();
        const fontes = await expandir(vertical ? [...retratos, ...horizontal] : [...horizontal, ...retratos]);
        if (signal.aborted) return;
        fontesPendentes = fontes;
      }
      while (fontesPendentes.length && permiteVideo()) {
        const src = fontesPendentes.shift();
        try {
          let fonte = src;
          if (location.protocol !== 'file:') {
            const blob = await obterBlob(src);
            if (signal.aborted) return;
            if (!blob) continue;
            url = URL.createObjectURL(blob);
            fonte = url;
          }
          if (!video.isConnected) canvas.after(video);
          await decodificar(signal, fonte);
          if (signal.aborted) return;
          if (!Number.isFinite(video.duration) || video.duration <= 0) throw new Error('Duração inválida');
          videoPronto = true;
          if (progresso <= .5 / (FPS * video.duration)) {
            exibindoVideo = true;
            redesenhar();
          }
          agendar();
          onVideo?.(true);
          return;
        } catch {
          if (signal.aborted) return;
          liberarVideo();
        }
      }
      // Todas as fontes falharam (ou Save-Data/2G entrou no meio): o app troca para o quadro final estático.
      if (!signal.aborted && !videoPronto && (!fontesPendentes.length || !permiteVideo())) onVideo?.(false);
    }

    async function carregarAbertura(signal) {
      const img = await carregarQuadro([vertical && cena.posterRetrato, cena.poster], signal, true);
      if (signal.aborted) return;
      poster = img;
      aberturaCarregada = true;
      if (!exibindoVideo) redesenhar();
      if (!quadroFinal) agendarMidia?.();
    }

    async function carregarEncerramento(signal) {
      const img = await carregarQuadro([vertical && cena.finalRetrato, cena.final], signal, quadroFinal);
      if (signal.aborted) return;
      ultimoQuadro = img;
      if (img && !exibindoVideo) redesenhar();
    }

    function carregarMidia() {
      if (descartado || quadroFinal || !aberturaCarregada) return;
      const { signal } = carga;
      if (ctx && !videoPronto && !baixandoVideo && fontesPendentes?.length !== 0 && permiteVideo()) {
        baixandoVideo = true;
        carregarVideo(signal).finally(() => { if (!signal.aborted) baixandoVideo = false; });
      }
    }

    function carregar() {
      carga = new AbortController();
      const { signal } = carga;
      if (quadroFinal) {
        carregarEncerramento(signal).then(() => {
          if (!signal.aborted && !ultimoQuadro) carregarAbertura(signal);
        });
      } else {
        carregarAbertura(signal);
      }
    }

    function resize() {
      if (descartado) return;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      const dpr = Math.min(devicePixelRatio || 1, 3);
      const escala = Math.min(dpr, LIMITE_CANVAS / Math.max(w, h, 1));
      const cw = Math.max(1, Math.round(w * escala)), ch = Math.max(1, Math.round(h * escala));
      const mudou = canvas.width !== cw || canvas.height !== ch;
      if (mudou) {
        canvas.width = cw;
        canvas.height = ch;
      }
      if (ctx) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
      }
      if (mudou) redesenhar();
    }

    function buscar() {
      raf = 0;
      if (!ativo || !videoPronto || video.seeking) return;
      const ultimo = Math.max(0, video.duration - .5 / FPS);
      const tempo = progresso * ultimo;
      if (Math.abs(video.currentTime - tempo) >= .5 / FPS) video.currentTime = tempo;
      else if (!exibindoVideo) { exibindoVideo = true; redesenhar(); }
    }

    function agendar() {
      if (ativo && videoPronto && !raf) raf = requestAnimationFrame(buscar);
    }

    video.addEventListener('seeked', () => {
      if (!videoPronto) return;
      exibindoVideo = true;
      redesenhar();
      agendar();
    });
    video.addEventListener('error', () => {
      if (!videoPronto) return;
      liberarVideo();
      redesenhar();
      if (fontesPendentes?.length) agendarMidia?.();
      else onVideo?.(false);
    });

    function stop() {
      ativo = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }

    resize();
    carregar();
    return {
      setProgress(valor) {
        const proximo = Number.isFinite(valor) ? clamp(valor) : 0;
        if (progresso === proximo) return;
        progresso = proximo;
        agendar();
      },
      carregarMidia,
      resize,
      start() { if (!descartado) { ativo = true; agendar(); } },
      stop,
      dispose() {
        if (descartado) return;
        descartado = true;
        stop();
        carga?.abort();
        liberarVideo();
        video.remove();
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };
  }

  function iniciarCena(config = {}) {
    const canvas = document.querySelector('#cena');
    const hero = canvas?.closest('#hero');
    if (!hero || !config.arquivos || (Array.isArray(config.arquivos) && !config.arquivos.length)) return;

    const caminhos = Array.isArray(config.arquivos) ? config.arquivos : [];
    const conhecidos = new Set(caminhos.map(caminho => caminho.replace(/^(?:\.\/)?(?:assets\/)?/, '')));
    const disponivel = caminho => config.arquivos === true || conhecidos.has(caminho.replace('/hamburgueria/assets/', ''));
    const base = '/hamburgueria/assets/cena/';
    const resolve = (nome, formatos) => {
      const caminho = base + nome;
      const semExtensao = caminho.replace(/\.[^.]+$/, '');
      return disponivel(caminho) || formatos.some(ext => disponivel(semExtensao + ext)) ? caminho : '';
    };
    const video = nome => resolve(nome, MODERNOS.map(({ ext }) => ext));
    const imagem = nome => resolve(nome, ['.avif', '.webp']);
    const cenaConfig = {
      video: video('cena.mp4'),
      videoRetrato: video('cena-retrato.mp4'),
      videoRetratoLeve: video('cena-retrato-leve.mp4'),
      poster: imagem('cena-poster.jpg'),
      posterRetrato: imagem('cena-poster-retrato.jpg'),
      final: imagem('cena-final.jpg'),
      finalRetrato: imagem('cena-final-retrato.jpg'),
      foco: config.foco || [.75, .52]
    };
    if (!Object.entries(cenaConfig).some(([chave, valor]) => chave !== 'foco' && valor)) return;

    const movimento = matchMedia('(prefers-reduced-motion: reduce)');
    const empilhado = matchMedia(config.mediaVertical || '(max-width: 900px)');
    const painel = canvas.closest('.hero-media') || canvas.parentElement;
    const controle = hero.querySelector('[data-cena-toggle]');
    const indicador = hero.querySelector('[data-cena-progresso]');
    const timeline = hero.querySelector('[data-cena-timeline]');
    const etapas = [...hero.querySelectorAll('[data-cena-etapa]')];
    const barra = indicador?.parentElement;
    const temVideo = Boolean(cenaConfig.video || cenaConfig.videoRetrato || cenaConfig.videoRetratoLeve);
    const eventos = new AbortController();
    const { signal } = eventos;
    let cena, pin, observer, perto = !('IntersectionObserver' in window);
    let paginaCarregada = document.readyState === 'complete';
    let midiaAgendada = false, instalacao = 0, pausada = false, prontaParaFixar = false;
    let etapaAtual = -1;
    const abertura = { posicao: 0 };
    let entrada;

    function atualizar(progresso) {
      if (pausada) return;
      cena?.setProgress(abertura.posicao + (1 - abertura.posicao) * progresso);
      if (indicador) indicador.style.transform = 'scaleX(' + progresso + ')';
      if (barra) barra.setAttribute('aria-valuenow', String(Math.round(progresso * 100)));
      const etapa = etapas.findLastIndex(botao => Number(botao.dataset.cenaEtapa) <= progresso);
      if (etapa !== etapaAtual) {
        etapaAtual = etapa;
        etapas.forEach((botao, index) => {
          if (index === etapa) botao.setAttribute('aria-current', 'step');
          else botao.removeAttribute('aria-current');
        });
      }
    }

    function agendarMidia() {
      if (!cena || !paginaCarregada || !perto || document.hidden || midiaAgendada || movimento.matches || !permiteVideo()) return;
      midiaAgendada = true;
      const carregar = () => {
        midiaAgendada = false;
        if (!signal.aborted && perto && !document.hidden && !movimento.matches && permiteVideo()) cena?.carregarMidia();
      };
      if (typeof requestIdleCallback === 'function') requestIdleCallback(carregar, { timeout: 1600 });
      else setTimeout(carregar, 120);
    }

    function removerPin() {
      prontaParaFixar = false;
      entrada?.kill();
      entrada = null;
      abertura.posicao = 0;
      pin?.scrollTrigger.kill(true);
      pin?.kill();
      pin = null;
      hero.classList.remove('hero--fixa');
      if (indicador) indicador.style.removeProperty('transform');
      if (timeline?.contains(document.activeElement)) {
        hero.querySelector('.hero-actions a, a[href], button:not([data-cena-toggle])')?.focus({ preventScroll: true });
      }
      if (controle) controle.hidden = true;
      if (timeline) timeline.hidden = true;
    }

    const inicioNoRodape = () => empilhado.matches || hero.offsetHeight > innerHeight;
    function instalarPin() {
      if (!prontaParaFixar || pin) return;
      const medida = hero.getBoundingClientRect();
      const inicio = Math.max(0, scrollY + (inicioNoRodape() ? medida.bottom - innerHeight : medida.top));
      // Inserir o espaço do pin depois desse ponto deslocaria a seção que já está visível.
      if (scrollY > inicio + 2) return;
      const progresso = { atual: 0 };
      pin = window.gsap.to(progresso, {
        atual: 1,
        ease: 'none',
        onUpdate: () => atualizar(progresso.atual),
        scrollTrigger: {
          trigger: hero,
          start: () => inicioNoRodape() ? 'clamp(bottom bottom)' : 'clamp(top top)',
          end: () => '+=' + Math.round(innerHeight * (empilhado.matches ? .8 : 1.3)),
          pin: true,
          pinSpacing: true,
          scrub: .4,
          anticipatePin: 1
        }
      });
      hero.classList.add('hero--fixa');
      if (controle) controle.hidden = false;
      if (timeline) timeline.hidden = false;
      atualizar(pin.progress());
      const fracao = clamp(Number(config.abertura?.fracao) || 0);
      if (fracao > 0) {
        entrada = window.gsap.to(abertura, {
          posicao: fracao,
          duration: Math.max(.1, Number(config.abertura.segundos) || 1.6),
          ease: 'none',
          paused: pausada || !perto || document.hidden,
          onUpdate: () => { if (pin) atualizar(pin.progress()); }
        });
      }
    }

    function sincronizar() {
      entrada?.paused(pausada || !perto || document.hidden);
      if (perto && !document.hidden) {
        cena?.start();
        agendarMidia();
      } else cena?.stop();
    }

    async function configurar(forcarFinal = false) {
      const atual = ++instalacao;
      removerPin();
      hero.classList.remove('hero--video', 'hero--still');
      cena?.dispose();
      cena = null;
      let quadroFinal = forcarFinal || !temVideo || movimento.matches || !permiteVideo();
      if (!quadroFinal) {
        if (!paginaCarregada) {
          await new Promise(resolve => addEventListener('load', resolve, { once: true, signal }));
        }
        if (atual !== instalacao || signal.aborted) return;
        quadroFinal = !(await garantirBibliotecas());
        if (atual !== instalacao || signal.aborted) return;
        if (!quadroFinal) window.gsap.registerPlugin(window.ScrollTrigger);
      }
      cena = createCena(canvas, {
        cena: cenaConfig,
        quadroFinal,
        vertical: empilhado.matches,
        disponivel,
        agendarMidia,
        onFrame: () => hero.classList.add(quadroFinal ? 'hero--still' : 'hero--video'),
        onVideo: ok => {
          if (atual !== instalacao) return;
          if (!ok) {
            configurar(true);
            return;
          }
          prontaParaFixar = true;
          instalarPin();
        }
      });
      sincronizar();
    }

    const alterarPreferencia = () => configurar();
    function definirPausa(valor) {
      pausada = valor;
      entrada?.paused(valor || !perto || document.hidden);
      if (controle) controle.textContent = pausada ? 'Retomar animação' : 'Pausar animação';
    }
    if (controle) controle.addEventListener('click', () => {
      definirPausa(!pausada);
      if (!pausada && pin) atualizar(pin.progress());
    }, { signal });
    for (const botao of etapas) botao.addEventListener('click', () => {
      if (!pin) return;
      const { start, end } = pin.scrollTrigger;
      const destino = Number(botao.dataset.cenaIr);
      definirPausa(false);
      window.scrollTo({ top: Math.ceil(start + (end - start) * destino), behavior: 'instant' });
    }, { signal });
    if (!paginaCarregada) addEventListener('load', () => {
      paginaCarregada = true;
      agendarMidia();
    }, { once: true, signal });
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(([entrada]) => {
        perto = entrada.isIntersecting;
        sincronizar();
      }, { rootMargin: '180px 0px' });
      observer.observe(hero);
    }
    const resize = 'ResizeObserver' in window ? new ResizeObserver(() => {
      cena?.resize();
      instalarPin();
    }) : null;
    if (resize) resize.observe(painel);
    else addEventListener('resize', () => cena?.resize(), { passive: true, signal });
    addEventListener('scroll', instalarPin, { passive: true, signal });
    document.addEventListener('visibilitychange', sincronizar, { signal });
    movimento.addEventListener('change', alterarPreferencia, { signal });
    empilhado.addEventListener('change', alterarPreferencia, { signal });
    navigator.connection?.addEventListener('change', alterarPreferencia, { signal });
    addEventListener('pagehide', evento => {
      if (evento.persisted) return;
      eventos.abort();
      resize?.disconnect();
      observer?.disconnect();
      removerPin();
      cena?.dispose();
    }, { signal });
    configurar();
  }

  window.iniciarCena = iniciarCena;
})();
