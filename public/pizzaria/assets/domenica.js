"use strict";

const assets = new URL(".", document.currentScript.src);
const foto = arquivo => new URL(arquivo, assets).href;
const reais = new Intl.NumberFormat("pt-BR", {style:"currency", currency:"BRL"});
const cardapio = {
  pizzas: [
    ["Margherita", "Molho de tomate, mozzarella, manjericão fresco e azeite.", 54],
    ["Calabresa", "Linguiça calabresa fatiada, cebola roxa e orégano.", 58],
    ["Funghi", "Cogumelos salteados, mozzarella, tomilho e parmesão.", 62],
    ["Diavola", "Salame picante, molho de tomate e fior di latte.", 64],
    ["Bianca", "Ricota, mozzarella, raspas de limão-siciliano e alecrim.", 59],
    ["Caponata", "Berinjela assada, azeitonas, alcaparras e molho de tomate.", 57],
    ["Salsiccia", "Linguiça fresca, mozzarella e folhas de sálvia.", 65]
  ],
  entradas: [
    ["Focaccia", "Massa alta de fermentação lenta, alecrim e sal grosso.", 24],
    ["Burrata", "Com tomates assados, azeite de manjericão e pão da casa.", 39]
  ],
  bebidas: [
    ["Limonata", "Limão-siciliano, soda e gelo. Copo de 350 ml.", 16],
    ["Chá de pêssego", "Chá-preto gelado com pêssego. Copo de 350 ml.", 14],
    ["Água com gás", "Garrafa de 300 ml.", 8]
  ],
  doces: [
    ["Tiramisù", "Mascarpone, café, biscoito e cacau.", 26],
    ["Panna cotta", "Creme de baunilha com calda de frutas vermelhas.", 22]
  ]
};

const cesta = new Map();
const pedido = document.querySelector("#pedido");
const lista = document.querySelector("#itens");
const filme = document.querySelector("#filme");
const player = filme.querySelector("video");

function el(tag, classe, texto) {
  const no = document.createElement(tag);
  if (classe) no.className = classe;
  if (texto !== undefined) no.textContent = texto;
  return no;
}

function botao(texto, rotulo, classe, acao) {
  const b = el("button", classe, texto);
  b.type = "button";
  b.setAttribute("aria-label", rotulo);
  b.addEventListener("click", acao);
  return b;
}

function atualizarCesta() {
  const sacola = document.querySelector("#sacola");
  sacola.replaceChildren();
  let total = 0, unidades = 0;
  if (!cesta.size) sacola.append(el("p", "nota", "Escolha um item do cardápio para começar."));
  for (const [item, qtd] of cesta) {
    const [nome, , preco] = item;
    total += preco * qtd;
    unidades += qtd;
    const linha = el("div","linha-pedido");
    const legenda = el("div");
    legenda.append(el("strong","",nome),el("small","subtotal",reais.format(preco*qtd)));
    const quant = el("div","quant");
    for (const delta of [-1,1]) {
      const texto = delta === 1 ? "Adicionar" : "Retirar";
      const controle = botao(delta === 1 ? "+" : "−", texto+" uma unidade de "+nome, "", () => {
        const nova = qtd + delta;
        if (nova) cesta.set(item,nova); else cesta.delete(item);
        atualizarCesta();
        const proximo = Array.from(sacola.querySelectorAll("button")).find(b => b.getAttribute("aria-label") === controle.getAttribute("aria-label"));
        (proximo || sacola.querySelector("button") || document.querySelector("#voltar-cardapio")).focus();
      });
      if (delta === 1) quant.append(el("span","",qtd));
      quant.append(controle);
    }
    linha.append(legenda,quant);
    sacola.append(linha);
  }
  document.querySelector("#total").value = reais.format(total);
  document.querySelector(".contador").textContent = unidades || "";
}

function mostrarGrupo(grupo) {
  lista.replaceChildren();
  for (const item of cardapio[grupo]) {
    const [nome, descricao, preco] = item;
    const linha = el("article","item"), texto = el("div"), valor = el("div","valor");
    texto.append(el("h3","",nome),el("p","",descricao));
    valor.append(el("span","",reais.format(preco)),botao("+","Adicionar "+nome+" ao pedido","adicionar",() => {
      cesta.set(item,(cesta.get(item)||0)+1);
      atualizarCesta();
      pedido.showModal();
    }));
    linha.append(texto,valor);
    lista.append(linha);
  }
  document.querySelectorAll("[data-grupo]").forEach(b => b.setAttribute("aria-pressed",String(b.dataset.grupo===grupo)));
}

// A seleção usa os mesmos itens e preços do cardápio para manter os subtotais da sacola.
const nomesDaSelecao = ["Focaccia", "Margherita", "Diavola", "Tiramisù"];
const itensDoCardapio = Object.values(cardapio).flat();
const selecao = nomesDaSelecao.map(nome => itensDoCardapio.find(item => item[0] === nome));
if (selecao.every(Boolean)) {
  const adicionarSelecao = document.querySelector("#adicionar-selecao");
  document.querySelector("#preco-selecao").textContent = reais.format(selecao.reduce((total,item) => total + item[2], 0));
  adicionarSelecao.hidden = false;
  adicionarSelecao.addEventListener("click", () => {
    for (const item of selecao) cesta.set(item, (cesta.get(item) || 0) + 1);
    atualizarCesta();
    pedido.showModal();
  });
}
document.querySelectorAll("[data-grupo]").forEach(b => b.addEventListener("click",() => mostrarGrupo(b.dataset.grupo)));
document.querySelector("[data-pedido]").addEventListener("click",() => {atualizarCesta(); pedido.showModal();});
document.querySelector("#voltar-cardapio").addEventListener("click",() => {
  pedido.close();
  document.querySelector("#cardapio").scrollIntoView();
  document.querySelector(".filtros [aria-pressed=true]").focus({preventScroll:true});
});
document.querySelector("#abrir-filme").addEventListener("click",() => {
  const retrato = matchMedia("(max-width:900px)").matches;
  player.poster = foto("cena/cena-poster"+(retrato?"-retrato":"")+".webp");
  player.src = foto(retrato?"cena/cena-retrato-leve.mp4":"cena/cena.mp4");
  filme.showModal();
  player.play().catch(() => {});
});
filme.addEventListener("close", () => {player.pause(); player.removeAttribute("src"); player.load();});
document.querySelectorAll("dialog").forEach(d => {
  d.querySelector("[data-fechar]").addEventListener("click",() => d.close());
  d.addEventListener("click",e => {
    if(e.target!==d) return;
    const r = d.getBoundingClientRect();
    if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) d.close();
  });
});
const nav = document.querySelector("#nav"), toggle = document.querySelector(".menu-toggle");
function menu(aberto) {
  nav.classList.toggle("aberto",aberto);
  toggle.setAttribute("aria-expanded",String(aberto));
}
toggle.addEventListener("click",() => menu(toggle.getAttribute("aria-expanded") !== "true"));
nav.addEventListener("click",() => menu(false));
document.addEventListener("keydown",e => {if(e.key==="Escape" && nav.classList.contains("aberto")) {menu(false);toggle.focus();}});
mostrarGrupo("pizzas");
window.iniciarCena({arquivos:["cena/cena.mp4","cena/cena-retrato-leve.mp4","cena/cena-poster.webp","cena/cena-poster-retrato.webp","cena/cena-final.webp","cena/cena-final-retrato.webp"], foco:[.5,.5],mediaVertical:"(max-width:900px)"});
