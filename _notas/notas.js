/* Capa de notas para revisar una página en la preview.
   Anota cualquier elemento, guarda el selector y el texto actual, y copia
   todo como markdown para pegarlo en el chat. */
(() => {
  "use strict";

  if (window.__notas) return;
  if (new URLSearchParams(location.search).has("sinnotas")) return;
  window.__notas = true;

  const CLAVE = "notas:" + location.pathname;
  const MAX_TEXTO = 220;
  const ANCHO_POPOVER = 340;

  /** @type {{selector:string, seccion:string, textoOriginal:string, textoSugerido:string|null, nota:string, ancho:number, fecha:string}[]} */
  let notas = leer();
  let resaltado = null;
  let popAbierto = false;

  const normalizar = (texto) => (texto || "").replace(/\s+/g, " ").trim();

  function leer() {
    try {
      const crudo = JSON.parse(localStorage.getItem(CLAVE) || "[]");
      return Array.isArray(crudo) ? crudo : [];
    } catch {
      return [];
    }
  }

  function guardar() {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(notas));
    } catch {
      /* localStorage lleno o bloqueado */
    }
  }

  // ---------- UI ----------

  const host = document.createElement("div");
  host.id = "notas-host";
  const raiz = host.attachShadow({ mode: "open" });

  raiz.innerHTML = `
    <style>
      :host {
        all: initial;
      }
      * {
        box-sizing: border-box;
        margin: 0;
        padding: 0;
      }
      [hidden] {
        display: none !important;
      }
      .capa {
        position: fixed;
        inset: 0;
        z-index: 2147483000;
        pointer-events: none;
        font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
        font-size: 13px;
        line-height: 1.45;
        color: #16181d;
        -webkit-font-smoothing: antialiased;
      }
      .marco {
        position: fixed;
        border: 2px solid #2563eb;
        border-radius: 2px;
        pointer-events: none;
        transition: opacity 90ms linear;
      }
      .marco[hidden] {
        display: none;
      }
      .marco__tag {
        position: absolute;
        left: -2px;
        transform: translateY(-100%);
        padding: 1px 6px;
        border-radius: 3px 3px 0 0;
        background: #2563eb;
        color: #fff;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 11px;
        white-space: nowrap;
        max-width: 60vw;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .pines {
        position: fixed;
        inset: 0;
        pointer-events: none;
      }
      .pin {
        position: absolute;
        width: 20px;
        height: 20px;
        margin: -10px 0 0 -10px;
        border-radius: 50%;
        background: #2563eb;
        color: #fff;
        font-size: 11px;
        font-weight: 600;
        display: grid;
        place-items: center;
        box-shadow: 0 1px 3px rgb(0 0 0 / 0.25);
        pointer-events: auto;
        cursor: pointer;
      }
      .pin:hover {
        background: #1d4ed8;
      }
      .fab {
        position: fixed;
        right: 16px;
        bottom: 16px;
        pointer-events: auto;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        height: 40px;
        padding: 0 14px;
        border: 1px solid #1b1d23;
        border-radius: 999px;
        background: #16181d;
        color: #fff;
        font: inherit;
        font-weight: 500;
        cursor: pointer;
        box-shadow: 0 2px 10px rgb(0 0 0 / 0.18);
      }
      .fab:hover {
        background: #000;
      }
      .fab__n {
        display: inline-grid;
        place-items: center;
        min-width: 20px;
        height: 20px;
        padding: 0 5px;
        border-radius: 999px;
        background: #2563eb;
        font-size: 11px;
        font-weight: 600;
      }
      .fab__n[hidden] {
        display: none;
      }
      .panel {
        position: fixed;
        right: 16px;
        bottom: 16px;
        width: 340px;
        max-width: calc(100vw - 32px);
        max-height: calc(100vh - 32px);
        pointer-events: auto;
        display: flex;
        flex-direction: column;
        border: 1px solid #dcdfe6;
        border-radius: 10px;
        background: #fff;
        box-shadow: 0 8px 30px rgb(0 0 0 / 0.16);
        overflow: hidden;
      }
      .panel[hidden] {
        display: none;
      }
      .panel__head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 10px 12px;
        border-bottom: 1px solid #eceef2;
      }
      .panel__title {
        font-size: 12px;
        font-weight: 600;
        letter-spacing: 0.02em;
        text-transform: uppercase;
        color: #5b616e;
      }
      .panel__acciones {
        display: flex;
        align-items: center;
        gap: 2px;
      }
      .panel__body {
        overflow: auto;
        padding: 4px 0;
      }
      .panel__vacio {
        padding: 16px 12px;
        color: #6b7280;
      }
      .panel__pie {
        display: flex;
        gap: 8px;
        padding: 10px 12px;
        border-top: 1px solid #eceef2;
        background: #fafbfc;
      }
      .boton {
        pointer-events: auto;
        font: inherit;
        cursor: pointer;
        border-radius: 6px;
        border: 1px solid #dcdfe6;
        background: #fff;
        color: #16181d;
        padding: 6px 10px;
      }
      .boton:hover {
        border-color: #c3c8d2;
        background: #f5f6f8;
      }
      .boton--fuerte {
        border-color: #2563eb;
        background: #2563eb;
        color: #fff;
      }
      .boton--fuerte:hover {
        background: #1d4ed8;
        border-color: #1d4ed8;
      }
      .boton--fantasma {
        border-color: transparent;
        background: transparent;
        color: #5b616e;
        padding: 4px 6px;
      }
      .boton--fantasma:hover {
        background: #f0f2f5;
        color: #16181d;
      }
      .item {
        display: grid;
        grid-template-columns: 22px 1fr auto;
        gap: 8px;
        align-items: start;
        padding: 8px 12px;
        border-bottom: 1px solid #f1f2f5;
      }
      .item:last-child {
        border-bottom: 0;
      }
      .item__n {
        width: 22px;
        height: 22px;
        border-radius: 50%;
        background: #e8efff;
        color: #1d4ed8;
        font-size: 11px;
        font-weight: 600;
        display: grid;
        place-items: center;
      }
      .item__sel {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 11px;
        color: #6b7280;
        word-break: break-all;
      }
      .item__cuerpo {
        margin-top: 2px;
        word-break: break-word;
      }
      .item__cambio {
        display: block;
        margin-top: 3px;
        padding-left: 8px;
        border-left: 2px solid #2563eb;
        color: #1d4ed8;
      }
      .item__antes {
        color: #9aa1ad;
        text-decoration: line-through;
      }
      .pop {
        position: fixed;
        width: ${ANCHO_POPOVER}px;
        max-width: calc(100vw - 24px);
        pointer-events: auto;
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 12px;
        border: 1px solid #dcdfe6;
        border-radius: 10px;
        background: #fff;
        box-shadow: 0 8px 30px rgb(0 0 0 / 0.18);
      }
      .pop[hidden] {
        display: none;
      }
      .pop__sel {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 11px;
        color: #6b7280;
        word-break: break-all;
      }
      .pop__label {
        display: block;
        font-size: 11px;
        font-weight: 600;
        color: #5b616e;
        margin-bottom: 3px;
      }
      .pop textarea {
        font: inherit;
        width: 100%;
        resize: vertical;
        min-height: 34px;
        padding: 7px 8px;
        border: 1px solid #dcdfe6;
        border-radius: 6px;
        background: #fff;
        color: #16181d;
      }
      .pop textarea:focus {
        outline: 2px solid #bfd3ff;
        outline-offset: 1px;
        border-color: #2563eb;
      }
      .pop__texto {
        min-height: 62px;
      }
      .pop__nota {
        min-height: 56px;
      }
      .pop__acciones {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
      }
      .pop__ayuda {
        font-size: 11px;
        color: #9aa1ad;
      }
      .toast {
        position: fixed;
        left: 50%;
        bottom: 24px;
        transform: translateX(-50%);
        pointer-events: none;
        padding: 8px 14px;
        border-radius: 999px;
        background: #16181d;
        color: #fff;
        font-weight: 500;
        box-shadow: 0 4px 14px rgb(0 0 0 / 0.2);
      }
      .toast[hidden] {
        display: none;
      }
      @media (max-width: 640px) {
        .panel {
          right: 8px;
          left: 8px;
          bottom: 8px;
          width: auto;
          max-height: 70vh;
        }
        .pop {
          left: 12px;
          right: 12px;
          bottom: 12px;
          top: auto;
          width: auto;
        }
      }
    </style>

    <div class="capa">
      <div class="marco" hidden><span class="marco__tag"></span></div>
      <div class="pines"></div>
      <button class="fab" type="button">
        <span class="fab__texto">Anotar</span>
        <span class="fab__n" hidden>0</span>
      </button>
      <aside class="panel" hidden>
        <div class="panel__head">
          <span class="panel__title">Notas</span>
          <span class="panel__acciones">
            <button class="boton boton--fantasma" type="button" data-accion="salir">Salir</button>
            <button class="boton boton--fantasma" type="button" data-accion="cerrar">Cerrar</button>
          </span>
        </div>
        <div class="panel__body"></div>
        <div class="panel__pie">
          <button class="boton boton--fuerte" type="button" data-accion="copiar">Copiar notas</button>
          <button class="boton" type="button" data-accion="limpiar">Limpiar</button>
        </div>
      </aside>
      <form class="pop" hidden>
        <span class="pop__sel"></span>
        <label data-campo="texto">
          <span class="pop__label">Texto actual (edítalo para proponer el cambio)</span>
          <textarea class="pop__texto" spellcheck="false"></textarea>
        </label>
        <label>
          <span class="pop__label">Nota</span>
          <textarea class="pop__nota" spellcheck="false" placeholder="Qué cambia o qué no funciona"></textarea>
        </label>
        <div class="pop__acciones">
          <span class="pop__ayuda">Ctrl/⌘ + Enter guarda · Esc cierra</span>
          <button class="boton" type="button" data-accion="cancelar">Cancelar</button>
          <button class="boton boton--fuerte" type="button" data-accion="guardar">Guardar</button>
        </div>
      </form>
      <div class="toast" hidden></div>
    </div>
  `;

  const $ = (sel) => raiz.querySelector(sel);
  const marco = $(".marco");
  const marcoTag = $(".marco__tag");
  const pines = $(".pines");
  const fab = $(".fab");
  const fabTexto = $(".fab__texto");
  const fabN = $(".fab__n");
  const panel = $(".panel");
  const panelBody = $(".panel__body");
  const pop = $(".pop");
  const popSel = $(".pop__sel");
  const campoTextoWrap = $('[data-campo="texto"]');
  const campoTexto = $(".pop__texto");
  const campoNota = $(".pop__nota");
  const toast = $(".toast");

  // ---------- utilidades ----------

  function selectorDe(el) {
    if (el.id) return "#" + el.id;
    const partes = [];
    let nodo = el;
    let saltos = 0;
    while (nodo && nodo.nodeType === 1 && noEsRaiz(nodo) && saltos < 4) {
      let parte = nodo.tagName.toLowerCase();
      const clases = [...nodo.classList].filter((c) => c.length < 40);
      if (clases.length) parte += "." + clases.slice(0, 2).join(".");
      partes.unshift(parte);
      if (nodo.id) {
        partes[0] = "#" + nodo.id;
        break;
      }
      if (nodo.tagName === "SECTION" || nodo.hasAttribute("data-seccion")) break;
      nodo = nodo.parentElement;
      saltos += 1;
    }
    return partes.join(" ");
  }

  function noEsRaiz(nodo) {
    return nodo.tagName !== "BODY" && nodo.tagName !== "HTML";
  }

  function seccionDe(el) {
    const seccion = el.closest("section, [data-seccion]");
    if (!seccion) return "";
    if (seccion.dataset.seccion) return seccion.dataset.seccion;
    if (seccion.id) return seccion.id;
    return [...seccion.classList][0] || "";
  }

  function textoDe(el) {
    const propio = normalizar(el.innerText);
    if (propio) return propio;
    return normalizar(el.textContent);
  }

  function elementoBajoElPuntero(evento) {
    const el = document.elementFromPoint(evento.clientX, evento.clientY);
    if (!el) return null;
    if (el === host || (el.closest && el.closest("#notas-host"))) return null;
    if (el === document.documentElement || el === document.body) return null;
    return el;
  }

  function dentroDeNotas(evento) {
    return typeof evento.composedPath === "function" && evento.composedPath().includes(host);
  }

  function rectDe(el) {
    const r = el.getBoundingClientRect();
    return { top: r.top, left: r.left, width: r.width, height: r.height, bottom: r.bottom, right: r.right };
  }

  // ---------- resaltado ----------

  function pintarMarco() {
    if (!resaltado || !resaltado.isConnected || popAbierto) {
      marco.hidden = true;
      return;
    }
    const r = rectDe(resaltado);
    marco.hidden = false;
    marco.style.top = r.top + "px";
    marco.style.left = r.left + "px";
    marco.style.width = Math.max(r.width - 4, 0) + "px";
    marco.style.height = Math.max(r.height - 4, 0) + "px";
    marcoTag.textContent = selectorDe(resaltado);
    if (r.top < 24) {
      marcoTag.style.top = "100%";
      marcoTag.style.transform = "none";
      marcoTag.style.borderRadius = "0 0 3px 3px";
    } else {
      marcoTag.style.top = "-2px";
      marcoTag.style.transform = "translateY(-100%)";
      marcoTag.style.borderRadius = "3px 3px 0 0";
    }
  }

  let pendiente = false;
  function repintar() {
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(() => {
      pendiente = false;
      pintarMarco();
      pintarPines();
      if (popAbierto) ubicarPopover();
    });
  }

  // ---------- pines ----------

  function pintarPines() {
    pines.textContent = "";
    notas.forEach((nota, i) => {
      let el = null;
      try {
        el = document.querySelector(nota.selector);
      } catch {
        el = null;
      }
      if (!el) return;
      const r = rectDe(el);
      if (r.bottom < 0 || r.top > innerHeight) return;
      const pin = document.createElement("button");
      pin.type = "button";
      pin.className = "pin";
      pin.textContent = String(i + 1);
      pin.style.top = r.top + "px";
      pin.style.left = r.left + "px";
      pin.title = nota.nota || nota.selector;
      pin.addEventListener("click", () => abrirPanel());
      pines.append(pin);
    });
  }

  // ---------- popover ----------

  let seleccion = null;

  function abrirPopover(el) {
    const texto = textoDe(el);
    const tieneTexto = texto.length > 0 && texto.length <= MAX_TEXTO;
    seleccion = {
      el,
      selector: selectorDe(el),
      seccion: seccionDe(el),
      textoOriginal: texto.slice(0, MAX_TEXTO),
      ancho: innerWidth,
    };
    popSel.textContent = seleccion.selector;
    campoTextoWrap.hidden = !tieneTexto;
    campoTexto.value = tieneTexto ? texto.slice(0, MAX_TEXTO) : "";
    campoNota.value = "";
    popAbierto = true;
    marco.hidden = true;
    pop.hidden = false;
    ubicarPopover();
    if (tieneTexto) {
      campoTexto.focus();
      campoTexto.setSelectionRange(campoTexto.value.length, campoTexto.value.length);
    } else {
      campoNota.focus();
    }
  }

  function ubicarPopover() {
    if (!seleccion || pop.hidden) return;
    const r = rectDe(seleccion.el);
    const alto = pop.offsetHeight;
    const ancho = pop.offsetWidth;
    let left = r.right + 12;
    if (left + ancho > innerWidth - 12) left = r.left - ancho - 12;
    if (left < 12) left = Math.max(12, Math.min(r.left, innerWidth - ancho - 12));
    let top = r.top;
    if (top + alto > innerHeight - 12) top = Math.max(12, innerHeight - alto - 12);
    if (innerWidth <= 640) {
      left = 12;
      top = Math.max(12, innerHeight - alto - 12);
    }
    pop.style.left = left + "px";
    pop.style.top = top + "px";
  }

  function cerrarPopover() {
    popAbierto = false;
    pop.hidden = true;
    seleccion = null;
    pintarMarco();
  }

  function guardarNota() {
    if (!seleccion) return;
    const texto = campoTextoWrap.hidden ? "" : campoTexto.value.trim();
    const nota = campoNota.value.trim();
    const cambio = texto !== "" && normalizar(texto) !== seleccion.textoOriginal;
    if (!cambio && !nota) {
      cerrarPopover();
      return;
    }
    notas.push({
      selector: seleccion.selector,
      seccion: seleccion.seccion,
      textoOriginal: seleccion.textoOriginal,
      textoSugerido: cambio ? texto : null,
      nota,
      ancho: seleccion.ancho,
      fecha: new Date().toISOString(),
    });
    guardar();
    cerrarPopover();
    refrescar();
    avisar("Nota guardada");
  }

  // ---------- panel ----------

  function abrirPanel() {
    panel.hidden = false;
    fab.hidden = true;
    pintarPanel();
  }

  function cerrarPanel() {
    panel.hidden = true;
    fab.hidden = false;
  }

  /* Salir del modo: quita el parámetro de la URL y recarga. Las notas ya
     guardadas siguen en este navegador y vuelven con `?notas`. */
  function salirDelModo() {
    const url = new URL(location.href);
    url.searchParams.delete("notas");
    location.replace(url.toString());
  }

  function pintarPanel() {
    panelBody.textContent = "";
    if (!notas.length) {
      const vacio = document.createElement("p");
      vacio.className = "panel__vacio";
      vacio.textContent = "Todavía no hay notas. Haz click en cualquier elemento de la página.";
      panelBody.append(vacio);
      return;
    }
    notas.forEach((nota, i) => {
      const item = document.createElement("div");
      item.className = "item";

      const n = document.createElement("span");
      n.className = "item__n";
      n.textContent = String(i + 1);

      const cuerpo = document.createElement("div");
      const sel = document.createElement("div");
      sel.className = "item__sel";
      sel.textContent = (nota.seccion ? nota.seccion + " · " : "") + nota.selector;
      cuerpo.append(sel);

      if (nota.textoSugerido) {
        const cambio = document.createElement("span");
        cambio.className = "item__cambio";
        const antes = document.createElement("span");
        antes.className = "item__antes";
        antes.textContent = nota.textoOriginal;
        cambio.append(antes, document.createElement("br"), document.createTextNode(nota.textoSugerido));
        cuerpo.append(cambio);
      }
      if (nota.nota) {
        const texto = document.createElement("div");
        texto.className = "item__cuerpo";
        texto.textContent = nota.nota;
        cuerpo.append(texto);
      }

      const borrar = document.createElement("button");
      borrar.type = "button";
      borrar.className = "boton boton--fantasma";
      borrar.textContent = "Borrar";
      borrar.addEventListener("click", () => {
        notas.splice(i, 1);
        guardar();
        refrescar();
        pintarPanel();
      });

      item.append(n, cuerpo, borrar);
      panelBody.append(item);
    });
  }

  // ---------- exportar ----------

  function aMarkdown() {
    const ancho = innerWidth;
    const lineas = [
      `Notas de ${location.pathname} (${ancho} px, ${new Date().toLocaleDateString("es-CL")})`,
      "",
    ];
    notas.forEach((nota, i) => {
      lineas.push(`${i + 1}. ${nota.seccion ? nota.seccion + " · " : ""}${nota.selector}`);
      if (nota.textoSugerido) {
        lineas.push(`   antes: "${nota.textoOriginal}"`);
        lineas.push(`   después: "${nota.textoSugerido}"`);
      } else if (nota.textoOriginal) {
        lineas.push(`   texto: "${nota.textoOriginal}"`);
      }
      if (nota.nota) lineas.push(`   nota: ${nota.nota}`);
      if (nota.ancho && Math.abs(nota.ancho - ancho) > 2) lineas.push(`   anotada en ${nota.ancho} px`);
      lineas.push("");
    });
    return lineas.join("\n").trim();
  }

  async function copiar() {
    if (!notas.length) {
      avisar("No hay notas para copiar");
      return;
    }
    const texto = aMarkdown();
    anunciarPadre(texto);
    try {
      await navigator.clipboard.writeText(texto);
      avisar("Notas copiadas");
    } catch {
      const area = document.createElement("textarea");
      area.value = texto;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.append(area);
      area.select();
      try {
        document.execCommand("copy");
        avisar("Notas copiadas");
      } catch {
        avisar("No se pudo copiar");
      }
      area.remove();
    }
  }

  function anunciarPadre(texto) {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        { tipo: "notas", ruta: location.pathname, markdown: texto, notas },
        "*",
      );
    }
  }

  let relojAviso = 0;
  function avisar(mensaje) {
    toast.textContent = mensaje;
    toast.hidden = false;
    clearTimeout(relojAviso);
    relojAviso = setTimeout(() => {
      toast.hidden = true;
    }, 2200);
  }

  function refrescar() {
    if (notas.length) {
      fabTexto.textContent = "Notas";
      fabN.hidden = false;
      fabN.textContent = String(notas.length);
    } else {
      fabTexto.textContent = "Anotar";
      fabN.hidden = true;
    }
    pintarPines();
    if (!panel.hidden) pintarPanel();
  }

  // ---------- eventos de la página ----------

  document.addEventListener(
    "pointermove",
    (evento) => {
      if (evento.pointerType === "touch") return;
      if (dentroDeNotas(evento)) {
        resaltado = null;
        repintar();
        return;
      }
      const el = elementoBajoElPuntero(evento);
      if (el === resaltado) return;
      resaltado = el;
      repintar();
    },
    { capture: true, passive: true },
  );

  document.addEventListener(
    "click",
    (evento) => {
      if (dentroDeNotas(evento)) return;
      const destino = evento.target;
      if (!(destino instanceof Element)) return;
      if (destino === document.documentElement || destino === document.body) return;
      evento.preventDefault();
      evento.stopPropagation();
      abrirPopover(destino);
    },
    { capture: true },
  );

  document.addEventListener(
    "keydown",
    (evento) => {
      if (evento.key === "Escape") {
        if (popAbierto) {
          cerrarPopover();
          evento.preventDefault();
        } else if (!panel.hidden) {
          cerrarPanel();
          evento.preventDefault();
        }
        return;
      }
      if (popAbierto && evento.key === "Enter" && (evento.metaKey || evento.ctrlKey)) {
        evento.preventDefault();
        guardarNota();
      }
    },
    { capture: true },
  );

  addEventListener("scroll", repintar, { passive: true });
  addEventListener("resize", repintar);

  // ---------- eventos de la capa ----------

  fab.addEventListener("click", abrirPanel);

  panel.addEventListener("click", (evento) => {
    const accion = evento.target.closest("[data-accion]")?.dataset.accion;
    if (accion === "cerrar") cerrarPanel();
    if (accion === "salir") salirDelModo();
    if (accion === "copiar") copiar();
    if (accion === "limpiar") {
      notas = [];
      guardar();
      refrescar();
      pintarPanel();
      avisar("Notas borradas");
    }
  });

  pop.addEventListener("click", (evento) => {
    const accion = evento.target.closest("[data-accion]")?.dataset.accion;
    if (accion === "guardar") guardarNota();
    if (accion === "cancelar") cerrarPopover();
  });

  pop.addEventListener("submit", (evento) => {
    evento.preventDefault();
    guardarNota();
  });

  // ---------- arranque ----------

  const montar = () => {
    document.body.append(host);
    refrescar();
  };

  if (document.body) montar();
  else addEventListener("DOMContentLoaded", montar, { once: true });
})();
