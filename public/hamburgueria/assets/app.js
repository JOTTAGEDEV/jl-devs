"use strict";

const main = document.querySelector("#conteudo");
const controls = document.querySelector("#site-controls");
const categories = CONFIG.cardapio.filter((category) => category.itens.length);
const items = categories.flatMap((category) => category.itens);
const featured = items.find((item) => item.id === CONFIG.destaque.item);
const menuEnabled = CONFIG.secoes.cardapio && categories.length > 0;
const orderEnabled = CONFIG.secoes.pedir && items.length > 0;
const visitEnabled = CONFIG.secoes.visite && Boolean(CONFIG.endereco || CONFIG.horarios.length);
const sceneConfigured = CONFIG.midiaFlow?.arquivos === true || Boolean(CONFIG.midiaFlow?.arquivos?.length);
const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const localClock = new Intl.DateTimeFormat("en-US", {
  timeZone: CONFIG.timezone,
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function h(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== false && value != null) element.setAttribute(name, value === true ? "" : String(value));
  }
  element.append(...children.flat(Infinity).filter((child) => child !== false && child != null));
  return element;
}

function limpo(value) {
  return String(value ?? "").replace(/\[(?:TROCAR|EDITAR)[^\]]*\]/gi, "").trim();
}

function photo(path, alt, className = "", highPriority = false) {
  const base = path.replace(/\.[^.]+$/, "");
  return h("picture", { class: className },
    h("source", { srcset: base + ".avif", type: "image/avif" }),
    h("source", { srcset: base + ".webp", type: "image/webp" }),
    h("img", { src: base + ".jpg", alt, loading: highPriority ? "eager" : "lazy",
      fetchpriority: highPriority ? "high" : "auto", decoding: "async" }));
}

function title(id, text) {
  return h("h2", { class: "section-title", id }, text);
}

function heading(id, text, description) {
  return h("div", { class: "section-heading" }, title(id, text), description && h("p", {}, description));
}

function section(id, className, ...children) {
  return h("section", { id, class: className, tabindex: "-1", "aria-labelledby": id + "-titulo" }, children);
}

function button(text, attributes = {}) {
  return h("button", { type: "button", class: "button", ...attributes }, text);
}

function link(text, href, className = "text-link", attributes = {}) {
  return h("a", { href, class: className, ...attributes }, text);
}

function action(text, item, mode) {
  const trigger = button(text, { "aria-haspopup": "dialog" });
  trigger.addEventListener("click", () => showOrder({ item: item?.id, mode }));
  return trigger;
}

function brand() {
  return h("a", { class: "brand", href: "#hero", "aria-label": CONFIG.marca + " " + CONFIG.assinatura + ", início" },
    h("span", { class: "brand__name", "aria-hidden": "true" }, CONFIG.marca.toLowerCase(), h("span", {}, ".")),
    h("span", { class: "brand__signature", "aria-hidden": "true" }, CONFIG.assinatura));
}

function publicUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function header() {
  const navToggle = button("Abrir menu", { class: "nav-toggle", "aria-expanded": "false", "aria-controls": "site-nav" });
  const nav = h("nav", { class: "header-nav", id: "site-nav", "aria-label": "Navegação principal" },
    menuEnabled && link("Cardápio", "#cardapio"),
    CONFIG.secoes.chapa && CONFIG.chapa.etapas.length > 0 && link("A grelha", "#chapa"),
    CONFIG.secoes.salao && CONFIG.galeria.some((image) => image.foto || image.reserva) && link("O salão", "#salao"),
    visitEnabled && link("Visite", "#visite"));
  const shell = h("header", { class: "site-header", "data-theme": "hero" },
    h("div", { class: "wrap nav-shell" }, brand(), navToggle, nav,
      orderEnabled && link("Pedir agora", "#pedir", "button header-order")));
  if (!nav.childElementCount) navToggle.hidden = true;
  let menuOpen = false;
  function setNav(open) {
    menuOpen = open;
    nav.classList.toggle("is-open", open);
    navToggle.setAttribute("aria-expanded", String(open));
    navToggle.textContent = open ? "Fechar menu" : "Abrir menu";
  }
  navToggle.addEventListener("click", () => setNav(!menuOpen));
  shell.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menuOpen) {
      setNav(false);
      navToggle.focus();
    }
  });
  shell.addEventListener("focusout", (event) => {
    if (menuOpen && event.relatedTarget && !nav.contains(event.relatedTarget) && event.relatedTarget !== navToggle) setNav(false);
  });
  nav.addEventListener("click", (event) => {
    const target = event.target.closest("a");
    if (target && menuOpen) {
      setNav(false);
      document.querySelector(target.hash)?.focus({ preventScroll: true });
    }
  });
  document.addEventListener("pointerdown", (event) => { if (menuOpen && !shell.contains(event.target)) setNav(false); });
  window.matchMedia("(max-width: 56.25em)").addEventListener("change", () => setNav(false));
  return shell;
}

function filmButton() {
  const available = CONFIG.midiaFlow?.arquivos;
  const included = path => available === true || (Array.isArray(available) && available.includes(path));
  const landscape = "cena/cena.mp4";
  const portrait = ["cena/cena-retrato.mp4", "cena/cena-retrato-leve.mp4"].find(included);
  if (!portrait && !included(landscape)) return null;

  const trigger = button("Ver a montagem", { class: "button button--quiet film-trigger", "aria-haspopup": "dialog" });
  trigger.addEventListener("click", () => {
    const mobile = matchMedia(CONFIG.midiaFlow.mediaVertical || "(max-width: 900px)").matches;
    const path = portrait && (mobile || !included(landscape)) ? portrait : landscape;
    const url = "/hamburgueria/assets/" + path;
    const { dialog, inner, close } = createDialog("filme", "Montagem na brasa", "Fechar filme", "dialog--film");
    const player = h("video", { src: url, controls: true, playsinline: true, muted: true, "aria-label": "Montagem do hambúrguer" });
    const direct = link("Abrir o vídeo", url, "text-link", { target: "_blank", rel: "noopener", hidden: true });
    player.addEventListener("error", () => { direct.hidden = false; });
    dialog.addEventListener("close", () => {
      player.pause();
      player.removeAttribute("src");
      player.load();
      dialog.remove();
    }, { once: true });
    inner.append(player, direct);
    controls.append(dialog);
    dialog.showModal();
    close.focus();
    player.play().catch(() => { if (dialog.open) direct.hidden = false; });
  });
  return trigger;
}

function hero() {
  const media = h("div", { class: "hero-media" },
    h("picture", { class: "hero-picture" },
      h("source", { media: "(max-width: 900px)", srcset: "/hamburgueria/assets/hero-mobile.avif", type: "image/avif" }),
      h("source", { media: "(max-width: 900px)", srcset: "/hamburgueria/assets/hero-mobile.webp", type: "image/webp" }),
      h("source", { media: "(max-width: 900px)", srcset: "/hamburgueria/assets/hero-mobile.jpg" }),
      h("source", { srcset: "/hamburgueria/assets/hero.avif", type: "image/avif" }),
      h("source", { srcset: "/hamburgueria/assets/hero.webp", type: "image/webp" }),
      h("img", { src: "/hamburgueria/assets/hero.jpg", width: 1600, height: 900, alt: "", fetchpriority: "high" })),
    h("canvas", { id: "cena", "aria-hidden": "true" }));
  const chapters = [
    ["Bancada", 0, 0],
    ["Brioche", 0.10, 0.20],
    ["Montagem", 0.30, 0.46],
    ["Finalização", 0.68, 1],
  ];
  const timeline = h("div", { class: "hero-timeline", "data-cena-timeline": "", hidden: true },
    h("div", { class: "hero-timeline__head" }, h("span", { class: "hero-timeline__cue" }, "Role para montar"),
      button("Pausar animação", { class: "scene-toggle", "data-cena-toggle": "", hidden: true })),
    h("div", { class: "scene-track", role: "progressbar", "aria-label": "Montagem do hambúrguer",
      "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": "0" },
    h("span", { class: "scene-progress", "data-cena-progresso": "", "aria-hidden": "true" })),
    h("ol", { class: "hero-chapters", role: "list", "aria-label": "Etapas da montagem" },
      chapters.map(([name, start, seek], index) => h("li", {}, button(name, {
        class: "hero-chapter", "data-cena-etapa": start, "data-cena-ir": seek, "aria-current": index === 0 ? "step" : null,
      })))));

  return section("hero", sceneConfigured ? "hero hero--prepared" : "hero", media, h("div", { class: "hero-scrim", "aria-hidden": "true" }),
    h("div", { class: "wrap hero-grid" },
      h("div", { class: "hero-copy" },
        h("p", { class: "hero-address" }, CONFIG.bairro, ", São Paulo"),
        h("h1", { id: "hero-titulo" }, h("span", {}, "Carne na"), " ", h("span", {}, "brasa.")),
        h("p", { class: "hero-lead" }, "Carne na grelha, brioche tostado e cada burger montado à mão."),
        h("div", { class: "hero-actions" },
          menuEnabled && link("Ver cardápio", "#cardapio", "button"),
          filmButton() || (orderEnabled && link("Pedir agora", "#pedir", "button button--quiet")))),
      timeline));
}

function timeLabel(value) {
  const [hours, minutes] = value.split(":").map(Number);
  if (hours === 0 && minutes === 0) return "meia-noite";
  return hours + "h" + (minutes ? String(minutes).padStart(2, "0") : "");
}

function toMinutes(value) {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function scheduleAt(day) {
  return CONFIG.horarios.find((entry) => entry.dias.includes(day) && entry.inicio && entry.fim);
}

function homeStatus(now) {
  const parts = Object.fromEntries(localClock.formatToParts(now).map(({ type, value }) => [type, value]));
  const currentDay = weekday.indexOf(parts.weekday);
  const time = parts.hour + ":" + parts.minute;
  const minutes = toMinutes(time);
  const today = scheduleAt(currentDay);
  const yesterday = scheduleAt((currentDay + 6) % 7);
  const overnight = yesterday && toMinutes(yesterday.fim) <= toMinutes(yesterday.inicio) && minutes < toMinutes(yesterday.fim);
  const open = today && minutes >= toMinutes(today.inicio) &&
    (minutes < toMinutes(today.fim) || toMinutes(today.fim) <= toMinutes(today.inicio));
  let status = "Fechado hoje";
  if (overnight || open) status = "Aberto até " + timeLabel((overnight ? yesterday : today).fim);
  else if (today) status = minutes < toMinutes(today.inicio) ? "Abre às " + timeLabel(today.inicio) : "Fechado agora";
  return { time, status };
}

function facts() {
  if (!CONFIG.secoes.fatos) return null;
  const label = h("span");
  const value = h("span");
  const values = [
    CONFIG.horarios.length > 0 && [label, value],
    CONFIG.bairro && ["Bairro", CONFIG.bairro + ", São Paulo"],
    CONFIG.pedido.retirada && ["Retirada no balcão", "Cerca de " + CONFIG.pedido.retirada],
    CONFIG.pedido.entrega && ["Entrega", CONFIG.pedido.entrega],
  ].filter(Boolean);
  if (!values.length) return null;
  if (CONFIG.horarios.length) {
    const render = () => {
      const state = homeStatus(new Date());
      label.textContent = "Hoje às " + state.time + " em SP";
      value.textContent = state.status;
    };
    render();
    setInterval(render, 60_000);
  }
  return h("section", { id: "fatos", class: "facts", "aria-label": "Informações rápidas" }, h("dl", { class: "wrap facts__grid" },
    values.map(([key, detail]) => h("div", { class: "facts__item" },
      h("dt", { class: "facts__label" }, key), h("dd", { class: "facts__value" }, detail)))));
}

function feature() {
  if (!CONFIG.secoes.destaque || !featured) return null;
  const ingredients = CONFIG.destaque.ingredientes;
  return section("da-casa", "feature section",
    h("div", { class: "wrap feature__grid" },
      CONFIG.destaque.imagem && photo(CONFIG.destaque.imagem, CONFIG.destaque.alt ?? featured.nome, "feature__media"),
      h("div", { class: "feature__copy" },
        title("da-casa-titulo", "O burger da casa."),
        h("p", { class: "feature__item-name" }, featured.nome),
        ingredients.length > 0 && h("ul", { class: "feature__ingredients", role: "list", "aria-label": "Ingredientes" },
          ingredients.map((ingredient) => h("li", {}, ingredient))),
        h("div", { class: "feature__actions" }, h("span", { class: "feature__price" }, money.format(featured.preco)),
          orderEnabled && action("Pedir este", featured)))));
}

function menu() {
  if (!menuEnabled) return null;
  const tabs = [];
  const panels = [];
  function selectTab(index, focus = false) {
    tabs.forEach((tab, i) => {
      const selected = index === i;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[i].hidden = !selected;
    });
    if (focus) tabs[index].focus();
  }
  for (const [index, category] of categories.entries()) {
    const tabID = "tab-" + category.id;
    const panelID = "painel-" + category.id;
    const tab = button(category.nome, {
      class: "menu__tab", id: tabID, role: "tab", "aria-controls": panelID,
      "aria-selected": String(index === 0), tabindex: index ? "-1" : "0",
    });
    tab.addEventListener("click", () => selectTab(index));
    tab.addEventListener("keydown", (event) => {
      const next = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length,
        Home: 0, End: tabs.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      selectTab(next, true);
    });
    tabs.push(tab);
    panels.push(h("div", { class: "menu__panel", id: panelID, role: "tabpanel", "aria-labelledby": tabID, hidden: index !== 0 },
      h("ul", { class: "menu__list", role: "list" }, category.itens.map((item) => {
        const className = "menu__row" + (item.foto ? "" : " menu__row--text");
        const row = h(orderEnabled ? "button" : "div", { type: orderEnabled ? "button" : null, class: className,
          "aria-haspopup": orderEnabled ? "dialog" : null },
        item.foto && photo(item.foto, "", "menu__thumb"),
        h("span", { class: "menu__text" }, h("strong", { class: "menu__name" }, item.nome),
          h("span", { class: "menu__description" }, item.texto)),
        h("span", { class: "menu__price" }, money.format(item.preco)));
        if (orderEnabled) row.addEventListener("click", () => showOrder({ item: item.id }));
        return h("li", {}, row);
      }))));
  }
  return section("cardapio", "menu section", h("div", { class: "wrap menu__layout" },
    heading("cardapio-titulo", "Cardápio.", orderEnabled ? "Escolha um item para montar seu pedido." : "Burgers, porções e bebidas da casa."),
    h("div", { class: "menu__content" },
      h("div", { class: "menu__tabs", role: "tablist", "aria-label": "Categorias do cardápio" }, tabs), panels)));
}

function processSection() {
  if (!CONFIG.secoes.chapa || !CONFIG.chapa.etapas.length) return null;
  return section("chapa", "process section", h("div", { class: "wrap process__grid" },
    CONFIG.chapa.imagem && photo(CONFIG.chapa.imagem, "Hambúrgueres na grelha com brasa e fumaça", "process__media"),
    h("div", { class: "process__copy" }, title("chapa-titulo", "A grelha"),
      h("ol", { class: "process__steps" }, CONFIG.chapa.etapas.map(([name, text]) => h("li", {},
        h("strong", {}, name), h("p", {}, text)))))));
}

function createDialog(id, titleText, closeLabel, className) {
  const nameID = id + "-titulo";
  const close = button(closeLabel, { class: "dialog-close" });
  const inner = h("div", { class: "dialog-inner" }, h("div", { class: "dialog-head" },
    h("h2", { id: nameID }, titleText), close));
  const dialog = h("dialog", { id, class: "dialog " + className, "aria-labelledby": nameID }, inner);
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
  return { dialog, inner, close };
}

function gallery() {
  const images = CONFIG.galeria.filter((image) => image.foto || image.reserva);
  if (!CONFIG.secoes.salao || !images.length) return null;
  const lightbox = createDialog("galeria-dialog", "O salão", "Fechar galeria", "dialog--gallery");
  const frame = h("div", { class: "lightbox-frame" });
  const counter = h("p", { class: "lightbox-counter", "aria-live": "polite" });
  const previous = button("Anterior", { class: "button button--quiet" });
  const next = button("Próxima", { class: "button button--quiet" });
  let index = 0;
  function selectImage(i) {
    index = (i + images.length) % images.length;
    const image = images[index];
    frame.replaceChildren(photo(image.foto || image.reserva, image.alt, "", true));
    counter.textContent = (index + 1) + " de " + images.length;
  }
  previous.addEventListener("click", () => selectImage(index - 1));
  next.addEventListener("click", () => selectImage(index + 1));
  lightbox.dialog.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key) || images.length < 2) return;
    event.preventDefault();
    selectImage(index + (event.key === "ArrowRight" ? 1 : -1));
  });
  lightbox.inner.append(frame, h("div", { class: "lightbox-controls", hidden: images.length < 2 }, previous, counter, next));
  controls.append(lightbox.dialog);
  const photos = images.map((image, i) => {
    const tile = h("button", { class: "gallery__item", type: "button", "aria-haspopup": "dialog",
      "aria-label": "Ampliar foto: " + image.alt }, photo(image.foto || image.reserva, image.alt));
    tile.addEventListener("click", () => {
      selectImage(i);
      lightbox.dialog.showModal();
      lightbox.close.focus();
    });
    return tile;
  });
  return section("salao", "gallery section", h("div", { class: "wrap" },
    heading("salao-titulo", "O salão", "Balcão de madeira, cozinha aberta e luz baixa no fim do dia."),
    h("div", { class: "gallery__grid", "data-count": images.length }, photos)));
}

function formField(label, id, element) {
  element.id = id;
  return h("div", { class: "field" }, h("label", { for: id }, label), element);
}

function orderSummary(options) {
  const item = items.find((entry) => entry.id === options.item) || items[0];
  const quantity = Math.max(1, Math.min(20, Math.floor(Number(options.quantity)) || 1));
  const mode = options.mode === "entrega" ? "entrega" : "retirada";
  const total = money.format(item.preco * quantity);
  const modeLabel = mode === "entrega" ? "Entrega" : "Retirada no balcão";
  return { item: item.id, quantity, mode, total, modeLabel,
    message: [
      "Oi, " + limpo(CONFIG.marca) + " " + limpo(CONFIG.assinatura) + "!",
      "Gostaria de pedir " + quantity + " × " + limpo(item.nome) + ".",
      "Recebimento: " + modeLabel + ".",
      "Subtotal: " + total + ".",
    ].join("\n") };
}

function orderForm(prefix, className, submitLabel, onSubmit, onUpdate) {
  const product = h("select", { name: "item" }, items.map((item) => h("option", { value: item.id }, item.nome)));
  const quantity = h("input", { name: "quantity", type: "number", value: "1", min: "1", max: "20", inputmode: "numeric", required: true });
  const mode = h("select", { name: "mode" },
    h("option", { value: "retirada" }, "Retirada no balcão"), h("option", { value: "entrega" }, "Entrega"));
  const summary = h("p", { class: "order__summary" });
  const form = h("form", { class: className },
    h("div", { class: "order__fields" }, formField("Item", prefix + "-item", product),
      formField("Quantidade", prefix + "-qtd", quantity), formField("Receber como", prefix + "-tipo", mode)),
    summary, button(submitLabel, { type: "submit" }));
  const read = () => orderSummary({ item: product.value, quantity: quantity.value, mode: mode.value });
  function update() {
    const order = read();
    summary.replaceChildren(h("span", {}, "Subtotal dos itens"), h("strong", {}, order.total));
    onUpdate?.(order);
  }
  function set(options) {
    const order = orderSummary(options);
    product.value = order.item;
    quantity.value = order.quantity;
    mode.value = order.mode;
    update();
  }
  form.addEventListener("input", update);
  form.addEventListener("change", update);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    onSubmit(read());
  });
  set({});
  return { form, set };
}

const phone = CONFIG.pedido.whatsapp.replace(/\D/g, "");
const liveWhatsApp = !CONFIG.demo && /^\d{11,15}$/.test(phone);
let orderModal;
let orderEditor;
let orderMessage;
let orderFeedback;

function buildOrderDialog() {
  orderModal = createDialog("pedido-dialog", "Seu pedido", "Fechar prévia", "dialog--order");
  orderMessage = h("pre", { class: "order-message", id: "pedido-mensagem", "aria-label": "Prévia da mensagem" });
  orderFeedback = h("p", { class: "dialog-feedback", role: "status" });
  orderEditor = orderForm("modal", "dialog-order-form", liveWhatsApp ? "Abrir WhatsApp" : "Copiar mensagem", async (order) => {
    if (liveWhatsApp) {
      window.open("https://wa.me/" + phone + "?text=" + encodeURIComponent(limpo(order.message)), "_blank", "noopener,noreferrer");
      return;
    }
    try {
      await navigator.clipboard.writeText(order.message);
      orderFeedback.textContent = "Mensagem copiada.";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(orderMessage);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      orderFeedback.textContent = "Mensagem selecionada. Use o comando de copiar do seu aparelho.";
    }
  }, (order) => {
    orderMessage.textContent = order.message;
    orderFeedback.textContent = "";
  });
  const orderSubmit = orderEditor.form.querySelector('button[type="submit"]');
  orderEditor.form.insertBefore(orderMessage, orderSubmit);
  orderModal.inner.append(h("p", { class: "dialog-note" }, CONFIG.demo
    ? "Prévia do WhatsApp. Esta demonstração não envia mensagens ou pedidos."
    : "Confira os itens antes de abrir o WhatsApp."), orderEditor.form, orderFeedback);
  controls.append(orderModal.dialog);
}

function showOrder(options = {}) {
  if (!orderModal) return;
  orderEditor.set(options);
  if (!orderModal.dialog.open) orderModal.dialog.showModal();
}

function ordering() {
  if (!orderEnabled) return null;
  const builder = orderForm("pedir", "order__builder", "Prévia do WhatsApp", showOrder);
  const ifood = publicUrl(CONFIG.pedido.ifood);
  const channels = [
    ["WhatsApp", "Monte a mensagem com seu item, quantidade e tipo de recebimento.",
      button("Montar mensagem", { class: "text-link" })],
    ifood && ["iFood", CONFIG.demo ? "Link de exemplo para a plataforma." : "Consulte o cardápio e as entregas no aplicativo.",
      link(CONFIG.demo ? "Abrir exemplo no iFood" : "Ver no iFood", ifood, "text-link", { target: "_blank", rel: "noopener noreferrer" })],
    ["Retirada no balcão", "Escolha a retirada e passe no balcão da casa em Pinheiros.",
      button("Selecionar retirada", { class: "text-link" })],
  ].filter(Boolean);
  channels[0][2].addEventListener("click", () => builder.form.querySelector("select").focus());
  channels.at(-1)[2].addEventListener("click", () => showOrder({ mode: "retirada" }));
  return section("pedir", "order section", h("div", { class: "wrap" },
    heading("pedir-titulo", "Pedir", "Monte seu pedido para entrega ou retirada no balcão."),
    h("div", { class: "order__grid" }, builder.form,
      h("div", { class: "order__channels" }, channels.map(([name, description, call]) =>
        h("article", { class: "order__channel" }, h("h3", {}, name), h("p", {}, description), call))))));
}

function visit() {
  if (!visitEnabled) return null;
  const map = publicUrl(CONFIG.mapa);
  return section("visite", "visit section", h("div", { class: "wrap visit__grid" },
    h("div", { class: "visit__address" }, title("visite-titulo", "Visite"),
      CONFIG.endereco && h("address", {}, CONFIG.endereco, h("br"), CONFIG.bairro + ", " + CONFIG.cidade),
      map && link("Ver rota no Google Maps", map, "button", { target: "_blank", rel: "noopener noreferrer" })),
    CONFIG.horarios.length > 0 && h("div", { class: "visit__hours" },
      h("h3", { id: "horarios-titulo" }, "Horários"),
      h("table", { "aria-labelledby": "horarios-titulo" },
        h("tbody", {}, CONFIG.horarios.map((entry) => h("tr", {},
          h("th", { scope: "row" }, entry.rotulo), h("td", {}, entry.inicio && entry.fim
            ? timeLabel(entry.inicio) + " – " + timeLabel(entry.fim) : "Fechado"))))))));
}

function questions() {
  if (!CONFIG.secoes.duvidas || !CONFIG.duvidas.length) return null;
  return section("duvidas", "faq section", h("div", { class: "wrap" }, heading("duvidas-titulo", "Dúvidas"),
    h("div", { class: "faq__grid" }, CONFIG.duvidas.map(([question, answer]) =>
      h("details", { class: "faq__item" }, h("summary", {}, question), h("p", {}, answer))))));
}

function footer() {
  const name = CONFIG.marca + " " + CONFIG.assinatura;
  return h("footer", { class: "site-footer" }, h("div", { class: "wrap" },
    h("div", { class: "footer-grid" },
      h("div", { class: "footer-brand" }, brand(), h("p", {}, "Hamburgueria em " + CONFIG.bairro + ".")),
      h("div", { class: "footer-column" }, h("h2", {}, "Explore"),
        menuEnabled && link("Cardápio", "#cardapio"), orderEnabled && link("Pedir", "#pedir"),
        visitEnabled && link("Visite", "#visite"), link("Voltar ao início", "#hero")),
      h("div", { class: "footer-column" }, h("h2", {}, "Endereço"), h("p", {}, CONFIG.endereco),
        h("p", {}, CONFIG.bairro + ", " + CONFIG.cidade)),
      h("div", { class: "footer-column" }, h("h2", {}, "Contato"), h("p", {}, CONFIG.email),
        h("p", {}, CONFIG.telefoneExemplo))),
    h("div", { class: "footer-legal" },
      h("div", {}, h("p", {}, name + " | São Paulo"), CONFIG.demo && h("p", {}, "Projeto demonstrativo")),
      h("div", { class: "footer-credit" }, h("p", {}, "Desenvolvido pela JL Devs"),
        link("Visitar a JL Devs", "https://jldevs.online/", "button footer-studio", { target: "_blank", rel: "noopener" })))));
}

function floatingOrder() {
  if (!orderEnabled || !("IntersectionObserver" in window)) return;
  const floating = link("Pedir", "#pedir", "button floating-order", { hidden: true });
  controls.append(floating);
  const tracked = [document.querySelector("#hero"), document.querySelector("#pedir"), document.querySelector(".site-footer")];
  const visible = new Map();
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) visible.set(entry.target, entry.isIntersecting);
    floating.hidden = visible.size < tracked.length || [...visible.values()].some(Boolean);
  });
  tracked.forEach((target) => observer.observe(target));
}

document.querySelector("#site-header").append(header());
if (orderEnabled) buildOrderDialog();
main.append(...[hero(), facts(), feature(), menu(), processSection(), gallery(), ordering(), visit(), questions()].filter(Boolean));
document.querySelector("#site-footer").append(footer());
floatingOrder();
if (sceneConfigured) window.iniciarCena?.(CONFIG.midiaFlow);

const siteHeader = document.querySelector(".site-header");
const heroSection = document.querySelector("#hero");
let headerFrame = 0;
function syncHeaderTheme() {
  headerFrame = 0;
  siteHeader.dataset.theme = heroSection.getBoundingClientRect().bottom > siteHeader.offsetHeight ? "hero" : "page";
}
function scheduleHeader() {
  if (!headerFrame) headerFrame = requestAnimationFrame(syncHeaderTheme);
}
addEventListener("scroll", scheduleHeader, { passive: true });
addEventListener("resize", scheduleHeader);
syncHeaderTheme();

if (location.hash) {
  const initialTarget = document.getElementById(location.hash.slice(1));
  if (initialTarget) requestAnimationFrame(() => initialTarget.scrollIntoView());
}
