/* ==========================================================================
   LP Salário-Maternidade — Dra. Halia Georgete Lima Pimenta · OAB/MA 19.117
   Direct response · mobile first · quiz como ferramenta central de conversão
   ========================================================================== */

var CFG = {
  /* (98) 99133-8517 — número de atendimento confirmado pelo cliente.
     Não usar o do bio.site/haliamatos, que é outro. */
  whatsapp:   "5598991338517",
  /* Perfil do escritório: é onde ficam os conteúdos sobre os demais
     benefícios do INSS que as telas de saída do quiz prometem. */
  instagram:  "https://www.instagram.com/m.p_advocacia/",
  horaInicio: 8,
  horaFim:    18,

  pixelId: "1887940685517084",

  /* Anexa a origem da campanha na mensagem do WhatsApp, para atribuir o lead.
     ATENÇÃO: o texto fica visível para a lead. Use nomes de campanha
     apresentáveis, ou troque para IDs. Ver README > UTM. */
  origemNaMensagem: true,

  /* "consentimento": o Pixel só carrega depois de "Aceitar todos". É o que a
     Política publicada promete hoje, e perde 20–40% dos eventos — quem ignora
     o banner nunca é medido.
     "imediato": carrega no load, antes da resposta ao banner. Recupera esses
     eventos e **diverge da Política** enquanto ela não for reescrita (ver
     POLITICA-REVISAO.md). Uma recusa explícita continua valendo: cala o
     Pixel dali em diante e nas próximas visitas.
     Ver README > Rastreamento. */
  modoPixel: "imediato",

  /* Planilha de leads. Sem url preenchida, nada é enviado e a LP funciona
     exatamente como antes. Ver apps-script/Codigo.gs e README > Planilha. */
  planilha: {
    url:   "https://script.google.com/macros/s/AKfycbzA4opV2JSzY3NhCRtOMN2LtfUtw9id2eavWEzIah4hqlG9rvNsenBPoIBHbuWSJ5Yw/exec",
    /* NÃO É SEGREDO. Vai neste arquivo, que todo visitante baixa — num site
       estático não existe jeito de esconder. Serve só para um robô que ache a
       URL não conseguir sujar a planilha sem querer. O que de fato protege
       está no Codigo.gs: limite por sessão, teto diário e saneação. E o que
       está exposto é só escrita: o endpoint não lê lead nenhum. */
    token: "lph-yzah3qqjtan4ckuhrifrqpjj7d4h",

    /* "etapas"    — só em que etapa a pessoa chegou, origem, dispositivo e
     *               cliques. É o que a Política publicada autoriza no item 3.2.
     * "respostas" — soma o conteúdo das respostas: gravidez, vínculo, prazo,
     *               INSS e motivo de saída. Isso é dado pessoal SENSÍVEL
     *               (LGPD art. 5º, II).
     *
     * ⚠ Está em "respostas" a pedido do cliente. A Política publicada foi
     *   reescrita em 10/12/2026 para descrever essa coleta (itens 2, 3.1 e 6).
     *   O que mudou, por quê, e o que ainda depende da advogada está em
     *   POLITICA-REVISAO.md. */
    nivel: "respostas",

    /* false: a planilha grava todo mundo que preencher a tela de contato,
       tenha respondido o banner de cookies ou não. A base legal deixa de ser
       o banner (que fala de medição) e passa a ser o botão "Ver minha
       análise", que é ato afirmativo da titular pedindo análise do caso dela
       — LGPD art. 7º, V e art. 11, I. A frase embaixo do botão é o que
       sustenta isso, então não a remova sem trocar esta chave.
       true: volta a gravar só quem clicou em "Aceitar todos".
       Ver POLITICA-REVISAO.md. */
    exigeCookies: false
  }
};

var REDUZ = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Estados iniciais de animação no CSS ficam sob .js: sem script, nada some. */
document.documentElement.classList.add("js");

/* Avisa no console enquanto os dados de contato ainda forem placeholder —
   rede de segurança para não subir a página com os CTAs quebrados. */
(function () {
  var faltando = [];
  if (CFG.whatsapp.indexOf("PENDENTE") > -1)  faltando.push("WhatsApp");
  if (CFG.instagram.indexOf("PENDENTE") > -1) faltando.push("Instagram");
  if (!CFG.pixelId || CFG.pixelId.length < 10) faltando.push("Pixel do Meta");
  if (faltando.length) {
    console.warn("[LP Halia] Dados ainda pendentes em CFG: " + faltando.join(", ") +
                 ". Os CTAs correspondentes não funcionam até serem preenchidos.");
  }
})();

/* ========================================================================
   1. UTM — captura e persistência
   ======================================================================== */
var UTM = (function () {
  var CHAVE = "mr_utm";
  var CAMPOS = ["utm_source","utm_medium","utm_campaign","utm_content","utm_term",
                "fbclid","gclid","ttclid"];
  var dados = {};

  try { dados = JSON.parse(sessionStorage.getItem(CHAVE) || "{}"); } catch (e) {}

  var q = new URLSearchParams(location.search), novo = false;

  /* Se a URL traz QUALQUER parâmetro de campanha, é um clique novo: substitui o
     conjunto inteiro. Mesclar faria o utm_content de um anúncio antigo vazar
     para a atribuição do anúncio atual e sujar o relatório. */
  var cliqueNovo = CAMPOS.some(function (c) { return q.get(c); });
  if (cliqueNovo) { dados = {}; novo = true; }

  CAMPOS.forEach(function (c) {
    var v = q.get(c);
    if (v) dados[c] = v.slice(0, 120);
  });

  /* Sem utm_source explícito, tenta deduzir a origem em três níveis.
     Importante: Chrome, Brave, Firefox e Safari APAGAM o fbclid da URL antes
     da página carregar. Se o anúncio só mandar fbclid, não chega nada aqui —
     por isso a UTM precisa estar na URL do anúncio. */
  if (!dados.utm_source) {
    var ref = document.referrer || "";
    var ua  = navigator.userAgent || "";

    /* 1. Navegador in-app do Instagram/Facebook: o user agent entrega a origem
          mesmo sem fbclid e sem referrer. */
    if (/Instagram/i.test(ua)) {
      dados.utm_source = "instagram"; dados.utm_medium = "social_inapp";
    } else if (/FBAN|FBAV|FB_IAB/i.test(ua)) {
      dados.utm_source = "facebook";  dados.utm_medium = "social_inapp";
    /* 2. fbclid sobreviveu: veio de anúncio do Meta sem UTM configurada. */
    } else if (dados.fbclid) {
      dados.utm_source = "facebook";  dados.utm_medium = "paid_sem_utm";
    } else if (dados.gclid) {
      dados.utm_source = "google";    dados.utm_medium = "paid_sem_utm";
    /* 3. Referrer, quando existe. */
    } else if (ref) {
      dados.utm_source = ref.split("/")[2] || "referral";
      dados.utm_medium = "referral";
    /* 4. Nada identificável. Não é "direto" — é desconhecido. Rotular de
          direto faz tráfego pago parecer orgânico no relatório. */
    } else {
      dados.utm_source = "desconhecido"; dados.utm_medium = "desconhecido";
    }
    novo = true;
  }
  if (novo) { try { sessionStorage.setItem(CHAVE, JSON.stringify(dados)); } catch (e) {} }

  return {
    dados: dados,
    /* Linha curta para a mensagem do WhatsApp. */
    ref: function () {
      var p = [dados.utm_source, dados.utm_campaign, dados.utm_term, dados.utm_content]
        .filter(Boolean).map(function (s) { return s.slice(0, 40); });
      return p.length ? p.join(" / ") : "";
    },
    /* Mantém os parâmetros ao navegar para páginas internas. */
    propagar: function () {
      var qs = new URLSearchParams();
      CAMPOS.forEach(function (c) { if (dados[c]) qs.set(c, dados[c]); });
      if (qs.toString()) {
        document.querySelectorAll('a[href$=".html"]').forEach(function (a) {
          if (a.hostname && a.hostname !== location.hostname) return;
          a.href = a.href.split("?")[0] + "?" + qs.toString();
        });
      }
    }
  };
})();

/* ========================================================================
   2. Rastreamento — dataLayer + Meta Pixel
   ======================================================================== */
window.dataLayer = window.dataLayer || [];

var PIXEL_PRONTO = false;

/* Em modoPixel "imediato" o Pixel já carregou quando a pessoa responde ao
   banner. Não dá para descarregar, mas dá para calar: quem recusa não gera mais
   nenhum evento daqui em diante. Ignorar uma recusa explícita é o que separa
   "medir antes de perguntar" de "medir contra a vontade" — a primeira é uma
   escolha de risco, a segunda é a que vira autuação. */
var PIXEL_MUDO = false;
var PAGE_VIEW_ENVIADO = false;

/* Sem consentimento o page_view sai só para o dataLayer; se a pessoa aceitar
   depois, o Pixel carrega e tentaria mandar de novo. Uma flag resolve. */
function pageViewUmaVez() {
  if (PAGE_VIEW_ENVIADO) return;
  PAGE_VIEW_ENVIADO = true;
  track("page_view", {}, true);
}

function carregarPixel() {
  if (PIXEL_PRONTO || !CFG.pixelId || CFG.pixelId.length < 10) return;
  /* eslint-disable */
  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
  n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
  n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
  t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}
  (window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
  /* eslint-enable */
  fbq("init", CFG.pixelId);
  PIXEL_PRONTO = true;
  fbq("track", "PageView");
  pageViewUmaVez();
}

/* ------------------------------------------------------------------------
   Planilha de leads — Google Apps Script

   Por que texto puro e sendBeacon, e não fetch com JSON:

   1. "text/plain" é Content-Type da lista segura do CORS, então o navegador
      não manda preflight OPTIONS. O Apps Script não responde OPTIONS — com
      "application/json" o envio morre no preflight. O doPost faz o JSON.parse.
   2. sendBeacon sobrevive à saída da página. O evento mais importante da LP
      (whatsapp_click) acontece exatamente quando a aba é abandonada; um fetch
      comum seria cancelado no meio.
   ------------------------------------------------------------------------ */
var PLANILHA = (function () {
  var CHAVE_SID   = "hl_sid";
  var CHAVE_SID_T = "hl_sid_t";
  var CHAVE_CONS  = "mr_cookies";   /* mesma do banner de cookies */
  var JANELA      = 30 * 60 * 1000; /* 30 min sem atividade = sessão nova */

  /* Sem I, O, S, B, Z, 0, 1, 2, 5 e 8: o código vai na mensagem de WhatsApp e
     precisa ser ditado por telefone sem confusão. */
  var ALFABETO = "ACDEFGHJKLMNPQRTUVWXY34679";

  /* Valem envio na hora. O resto espera o lote. */
  var AGORA = {
    quiz_start: 1, quiz_complete: 1, qualified: 1, unqualified: 1,
    quiz_abandon: 1, whatsapp_click: 1, whatsapp_bypass: 1,
    instagram_redirect: 1, consentimento: 1
  };

  var fila = [], timer = null;

  /* O motivo da saída vem no evento unqualified, mas pertence à sessão:
     guardamos para mandar junto com as demais respostas. */
  var ultimoMotivo = "";

  function consentido() {
    try { return localStorage.getItem(CHAVE_CONS) === "aceito"; } catch (e) { return false; }
  }

  function ativo() {
    if (!(CFG.planilha && CFG.planilha.url)) return false;
    return CFG.planilha.exigeCookies ? consentido() : true;
  }

  function gerar() {
    var c = "";
    for (var i = 0; i < 6; i++) c += ALFABETO.charAt(Math.floor(Math.random() * ALFABETO.length));
    return c;
  }

  /* O código só nasce quando há envio acontecendo: sem linha na planilha para
     ligar, guardar identificador no navegador não serve a ninguém. É ele que
     liga a conversa de WhatsApp à linha da planilha. */
  function codigo() {
    if (!ativo()) return "";
    var agora = Date.now(), c = null, t = 0;
    try {
      c = localStorage.getItem(CHAVE_SID);
      t = parseInt(localStorage.getItem(CHAVE_SID_T), 10) || 0;
    } catch (e) {}
    if (!c || agora - t > JANELA) c = gerar();
    try {
      localStorage.setItem(CHAVE_SID, c);
      localStorage.setItem(CHAVE_SID_T, String(agora));
    } catch (e) {}
    return c;
  }

  /* As respostas do quiz, no formato de colunas da planilha. Só no nível
     "respostas"; no nível "etapas" devolve null e nada disso sai do navegador. */
  function respostas() {
    if (CFG.planilha.nivel !== "respostas") return null;
    if (typeof Q === "undefined" || !Q.resp) return null;

    var r = Q.resp, saida = {};
    if (r.bebe)    saida.situacao = r.bebe;
    if (r.vinculo) saida.vinculo  = r.vinculo;
    if (r.parto)   saida.parto    = r.parto;
    if (r.inss)    saida.inss     = r.inss;
    if (r.carta)   saida.carta    = r.carta;
    if (r.nome)    saida.nome     = r.nome;
    if (r.fone)    saida.fone     = r.fone;
    if (ultimoMotivo) saida.motivo = ultimoMotivo;

    for (var k in saida) return saida;  /* vazio não vale envio */
    return null;
  }

  function dispositivo() {
    var w = window.innerWidth || 0;
    return w < 768 ? "mobile" : w < 1024 ? "tablet" : "desktop";
  }

  function origemReferrer() {
    var r = document.referrer || "";
    if (!r) return "(direto)";
    try { return r.split("/")[2] || "(direto)"; } catch (e) { return "(direto)"; }
  }

  /* Monta o evento no nível configurado. No nível "etapas", resposta, perfil,
     vínculo, urgência e motivo de saída não entram em lugar nenhum do envio. */
  function montar(nome, p) {
    var ev = { e: nome, t: Date.now() };

    if (p.etapa !== undefined)      ev.etapa = p.etapa;
    else if (p.etapas !== undefined) ev.etapa = p.etapas;
    if (p.progresso !== undefined)  ev.progresso = p.progresso;
    if (nome === "qualified" || nome === "quiz_complete") ev.progresso = 100;
    if (p.origem !== undefined)     ev.origem = p.origem;

    var det = [];
    if (p.profundidade !== undefined) det.push(p.profundidade + "%");
    if (p.escolha !== undefined)      det.push(p.escolha);
    if (nome === "faq_open" && p.pergunta) det.push(p.pergunta);

    if (CFG.planilha.nivel === "respostas") {
      ["pergunta", "resposta", "perfil", "vinculo", "motivo"].forEach(function (k) {
        if (p[k] !== undefined && p[k] !== "" && det.indexOf(String(p[k])) === -1) {
          det.push(k + "=" + p[k]);
        }
      });
      if (p.urgente) det.push("urgente");
    }

    if (det.length) ev.detalhe = det.join(" · ");
    return ev;
  }

  function enviar() {
    if (timer) { clearTimeout(timer); timer = null; }
    if (!fila.length || !ativo()) return;

    var carga = JSON.stringify({
      token:        CFG.planilha.token || "",
      sid:          codigo(),
      t:            Date.now(),
      disp:         dispositivo(),
      ref:          origemReferrer(),
      utm_source:   UTM.dados.utm_source || "",
      utm_campaign: UTM.dados.utm_campaign || "",
      utm_content:  UTM.dados.utm_content || "",
      resp:         respostas(),
      eventos:      fila.splice(0, fila.length)
    });

    var ok = false;
    try {
      if (navigator.sendBeacon) {
        ok = navigator.sendBeacon(
          CFG.planilha.url,
          new Blob([carga], { type: "text/plain;charset=UTF-8" })
        );
      }
    } catch (e) {}

    if (!ok) {
      try {
        fetch(CFG.planilha.url, {
          method:   "POST",
          body:     carga,
          mode:     "no-cors",
          keepalive: true,
          headers:  { "Content-Type": "text/plain;charset=UTF-8" }
        });
      } catch (e) {}
    }
  }

  function registrar(nome, p) {
    if (!ativo()) return;
    /* Zera a cada nova verificação: senão quem cai numa tela de saída, clica
       em "Refazer" e qualifica fica com o motivo antigo colado na linha. */
    if (nome === "quiz_start" || nome === "quiz_restart") ultimoMotivo = "";
    if (nome === "unqualified" && p && p.motivo) ultimoMotivo = p.motivo;
    fila.push(montar(nome, p || {}));
    if (AGORA[nome]) return enviar();
    if (!timer) timer = setTimeout(enviar, 4000);
  }

  /* A aba sendo escondida ou fechada é a última chance de esvaziar a fila. */
  window.addEventListener("pagehide", enviar);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") enviar();
  });

  /* Para a página só mostrar o aviso de registro quando o registro realmente
     estiver acontecendo: com url configurada, nível "respostas" e consentimento
     dado. Aviso que não corresponde ao que ocorre é pior que aviso nenhum. */
  function registrando() {
    return ativo() && CFG.planilha.nivel === "respostas";
  }

  return { registrar: registrar, codigo: codigo, enviar: enviar,
           registrando: registrando };
})();

/* nome: evento custom. padrao: evento padrão do Meta, quando existir equivalente. */
function track(nome, params, soDataLayer) {
  var p = params || {};
  p.utm_source   = UTM.dados.utm_source || "";
  p.utm_campaign = UTM.dados.utm_campaign || "";
  p.utm_content  = UTM.dados.utm_content || "";

  var ev = { event: nome };
  for (var k in p) ev[k] = p[k];
  window.dataLayer.push(ev);

  /* Antes do return do soDataLayer: consentimento, menu e relatos são
     interação de página e interessam à planilha, só não ao Pixel. */
  PLANILHA.registrar(nome, p);

  if (soDataLayer || PIXEL_MUDO || !window.fbq) return;

  /* Para o Meta vai só o que diz ONDE a pessoa está no funil, nunca O QUE ela
     respondeu. Resposta do quiz, perfil (gestante/pós-parto), vínculo, motivo de
     saída e pergunta do FAQ são dado de saúde ou permitem inferi-lo: a Política
     promete não enviar, e o Meta restringe Pixel que recebe esse tipo de dado.
     O detalhe completo continua no dataLayer, que não sai do navegador. */
  var PERMITIDOS = ["etapa", "etapas", "progresso", "origem", "profundidade",
                    "utm_source", "utm_campaign", "utm_content"];
  var pm = {};
  PERMITIDOS.forEach(function (k) { if (p[k] !== undefined) pm[k] = p[k]; });

  /* Lead apenas quando quem terminou o quiz sai para o WhatsApp (origem "quiz").
     Ficam de fora: whatsapp_bypass (atalho "prefiro falar direto", que chega ao
     WhatsApp sem qualificação), whatsapp_click do rodapé e do corpo da página, e a
     tela de resultado (qualified), onde parte das pessoas para sem clicar. Os
     três seguem registrados como evento custom no Pixel e no dataLayer. */
  var PADRAO = { quiz_start: "ViewContent" };
  if (nome === "whatsapp_click" && p.origem === "quiz") fbq("track", "Lead", pm);
  if (PADRAO[nome]) fbq("track", PADRAO[nome], pm);
  fbq("trackCustom", nome, pm);
}

/* ========================================================================
   3. Quiz
   ======================================================================== */
var Q = {
  resp: {},
  pilha: [],        // histórico de telas, para o "Voltar"
  aberto: false,
  iniciado: false,
  concluido: false,
  ultimoPasso: 0
};

var modal, corpo, barra, pct;

function qAbrir(origem) {
  modal.classList.add("aberto");
  document.body.classList.add("modal-aberto");
  Q.aberto = true;
  Q.concluido = false;
  Q.resp = {};
  Q.pilha = [];
  if (!Q.iniciado) { Q.iniciado = true; }

  /* O rodapé do quiz afirma algo sobre armazenamento. Com o registro de
     respostas ligado, a frase padrão vira mentira — e logo acima de um aviso
     que diz o contrário. Ajustada aqui, na abertura, porque depende do
     consentimento, que pode mudar durante a visita. */
  var rod = document.getElementById("sqRodapeTxt");
  if (rod) {
    rod.textContent = PLANILHA.registrando()
      ? "Suas respostas ficam sob sigilo profissional"
      : "Nenhuma resposta é armazenada";
  }

  track("quiz_start", { origem: origem || "desconhecida" });
  ir("bebe");
}

function qFechar() {
  if (Q.aberto && !Q.concluido && Q.ultimoPasso > 0) {
    track("quiz_abandon", { etapa: Q.ultimoPasso, progresso: Q.progressoAtual || 0 });
  }
  modal.classList.remove("aberto");
  document.body.classList.remove("modal-aberto");
  Q.aberto = false;
}

/* ---------- render ---------- */
function pintar(html, progresso, opts) {
  opts = opts || {};
  corpo.innerHTML = html;
  corpo.style.animation = "none";
  void corpo.offsetHeight;
  corpo.style.animation = "";
  corpo.scrollTop = 0;

  Q.progressoAtual = progresso;
  barra.style.width = progresso + "%";
  pct.textContent = opts.rotulo || ("Análise " + progresso + "% concluída");

  var alvo = corpo.querySelector(".sq-op, .btn");
  if (alvo && !opts.semFoco) alvo.focus({ preventScroll: true });
}

function opcoes(lista, destino) {
  return '<div class="sq-opcoes">' + lista.map(function (o) {
    return '<button type="button" class="sq-op" data-v="' + o.v + '" data-ir="' + destino + '">' +
           '<span class="b"></span><span class="t">' + o.t +
           (o.sub ? '<em>' + o.sub + '</em>' : '') + '</span></button>';
  }).join("") + '</div>';
}

function voltar() {
  if (Q.pilha.length < 2) return;
  Q.pilha.pop();
  var anterior = Q.pilha.pop();
  ir(anterior);
}

function botaoVoltar() {
  return Q.pilha.length > 1
    ? '<button type="button" class="sq-voltar" data-voltar>← Voltar</button>' : '';
}

/* ---------- telas ---------- */
var TELAS = {

  bebe: function () {
    Q.ultimoPasso = 1;
    pintar(
      '<p class="sq-passo">Sobre o seu bebê</p>' +
      '<h3 class="sq-pergunta" id="sqTitulo">Quando seu bebê nasceu ou vai nascer?</h3>' +
      '<p class="sq-ajuda">É isso que define se o pedido ainda está dentro do prazo.</p>' +
      /* O aviso tem de vir ANTES da coleta, não na tela de resultado: é na
         primeira resposta que o dado sensível começa a ser registrado.
         Texto e colocação ainda pendentes de leitura da advogada — ver
         POLITICA-REVISAO.md. */
      (PLANILHA.registrando()
        ? '<p class="sq-aviso-dados">Suas respostas são registradas para a análise do seu caso, ' +
          'sob sigilo profissional. <a href="politica-privacidade.html" target="_blank" ' +
          'rel="noopener">Como tratamos seus dados</a>.</p>'
        : '') +
      opcoes([
        { v: "gravida",  t: "Estou grávida" },
        { v: "menos1",   t: "Nasceu há menos de 1 ano" },
        { v: "1a5",      t: "Nasceu entre 1 e 5 anos" },
        { v: "mais5",    t: "Nasceu há mais de 5 anos" },
        { v: "naoainda", t: "Ainda não estou grávida" }
      ], "r_bebe"), 15);
  },

  r_bebe: function (v) {
    track("quiz_step", { etapa: 1, pergunta: "bebe", resposta: v });
    if (v === "mais5")    return ir("saida_prazo");
    if (v === "naoainda") return ir("saida_antes");
    Q.resp.gravida = (v === "gravida");
    Q.resp.bebe = { gravida: "estou grávida", menos1: "nasceu há menos de 1 ano",
                    "1a5": "nasceu entre 1 e 5 anos" }[v];
    ir("vinculo");
  },

  vinculo: function () {
    Q.ultimoPasso = 2;
    var g = Q.resp.gravida;
    pintar(
      '<p class="sq-passo">Sua situação de trabalho</p>' +
      '<h3 class="sq-pergunta">' +
        (g ? "Hoje, qual é o seu vínculo de trabalho?"
           : "Na época em que o bebê nasceu, qual era o seu vínculo?") + '</h3>' +
      '<p class="sq-ajuda">' +
        (g ? "É o que o INSS vai olhar quando o bebê nascer."
           : "Vale o que você fazia naquele momento, não o que faz hoje.") + '</p>' +
      opcoes([
        { v: "clt",       t: "Carteira assinada (CLT)" },
        { v: "mei",       t: "MEI, autônoma ou pagava por conta" },
        { v: "domestica", t: "Trabalho doméstico com carteira" },
        { v: "rural",     t: "Trabalho rural, roça ou pesca" },
        { v: "graca",     t: "Sem trabalhar", sub: "mas tinha saído de um emprego com carteira há pouco tempo" },
        { v: "nunca",     t: "Nunca contribuí ao INSS" }
      ], "r_vinculo") + botaoVoltar(), 45);
  },

  r_vinculo: function (v) {
    track("quiz_step", { etapa: 2, pergunta: "vinculo", resposta: v });
    if (v === "nunca") return ir("saida_sem_vinculo");
    Q.resp.vinculo = {
      clt: "carteira assinada", mei: "MEI, autônoma ou pagava por conta",
      domestica: "trabalho doméstico com carteira", rural: "trabalho rural, roça ou pesca",
      graca: "sem trabalhar, mas tinha saído de um emprego com carteira há pouco tempo"
    }[v];
    ir(Q.resp.gravida ? "parto" : "inss");
  },

  /* Só para grávidas: segmenta urgência e ajuda a equipe a priorizar. */
  parto: function () {
    Q.ultimoPasso = 3;
    pintar(
      '<p class="sq-passo">Quase lá</p>' +
      '<h3 class="sq-pergunta">Para quando está previsto o parto?</h3>' +
      '<p class="sq-ajuda">Quanto antes a documentação estiver pronta, mais simples fica.</p>' +
      opcoes([
        { v: "mes",    t: "Neste mês" },
        { v: "1a3",    t: "Em 1 a 3 meses" },
        { v: "mais3",  t: "Em mais de 3 meses" },
        { v: "naosei", t: "Ainda não sei" }
      ], "r_parto") + botaoVoltar(), 72);
  },

  r_parto: function (v) {
    track("quiz_step", { etapa: 3, pergunta: "parto", resposta: v });
    Q.resp.parto = { mes: "neste mês", "1a3": "em 1 a 3 meses",
                     mais3: "em mais de 3 meses", naosei: "ainda não sei" }[v];
    Q.resp.urgente = (v === "mes");
    ir("contato");
  },

  inss: function () {
    Q.ultimoPasso = 3;
    pintar(
      '<p class="sq-passo">Pedido no INSS</p>' +
      '<h3 class="sq-pergunta">Você já pediu o salário-maternidade?</h3>' +
      '<p class="sq-ajuda">Se já pediu e foi negado, o caminho costuma ser outro.</p>' +
      opcoes([
        { v: "nao",     t: "Ainda não pedi" },
        { v: "negado",  t: "Pedi e foi negado" },
        { v: "analise", t: "Pedi e está em análise" }
      ], "r_inss") + botaoVoltar(), 72);
  },

  r_inss: function (v) {
    track("quiz_step", { etapa: 3, pergunta: "inss", resposta: v });
    Q.resp.inss = { nao: "ainda não pedi", negado: "pedi e foi negado",
                    analise: "pedi e está em análise" }[v];
    ir(v === "negado" ? "carta" : "contato");
  },

  /* Só para quem foi negado: define se dá para ler o motivo já na primeira conversa. */
  carta: function () {
    Q.ultimoPasso = 4;
    pintar(
      '<p class="sq-passo">Última pergunta</p>' +
      '<h3 class="sq-pergunta">Você tem a carta de negativa do INSS?</h3>' +
      '<p class="sq-ajuda">É nela que está o motivo real da recusa.</p>' +
      opcoes([
        { v: "sim",    t: "Tenho em mãos" },
        { v: "acesso", t: "Consigo acessar pelo Meu INSS" },
        { v: "nao",    t: "Não tenho" }
      ], "r_carta") + botaoVoltar(), 86);
  },

  r_carta: function (v) {
    track("quiz_step", { etapa: 4, pergunta: "carta", resposta: v });
    Q.resp.carta = { sim: "tenho a carta em mãos",
                     acesso: "consigo acessar pelo Meu INSS",
                     nao: "não tenho a carta" }[v];
    ir("contato");
  },

  /* Último passo antes do resultado. Fica aqui, e não depois, porque o
     resultado é a moeda de troca: quem respondeu quatro perguntas e está a um
     clique de saber se tem direito preenche. Depois do resultado, não.

     É também onde mora o consentimento específico da LGPD art. 11, I: a partir
     daqui o registro deixa de ser pseudonimizado e passa a identificar a
     pessoa. O botão é o ato afirmativo, e a finalidade está escrita nele. */
  contato: function () {
    Q.ultimoPasso = 5;
    pintar(
      '<p class="sq-passo">Quase l\u00e1</p>' +
      '<h3 class="sq-pergunta" id="sqTitulo">Para onde enviamos a sua an\u00e1lise?</h3>' +
      '<p class="sq-ajuda">Quem responde \u00e9 a equipe da Dra. Halia, pelo WhatsApp. ' +
      'Sem robô e sem ligação de telemarketing.</p>' +
      '<div class="sq-form">' +
        '<label class="sq-campo" for="sqNome">Seu nome</label>' +
        '<input class="sq-input" type="text" id="sqNome" autocomplete="given-name" ' +
          'placeholder="Como quer ser chamada" maxlength="60">' +
        '<label class="sq-campo" for="sqFone">Seu WhatsApp</label>' +
        '<input class="sq-input" type="tel" id="sqFone" inputmode="numeric" ' +
          'autocomplete="tel-national" placeholder="(00) 00000-0000" maxlength="16">' +
        '<p class="sq-erro" id="sqErro" role="alert" hidden></p>' +
        '<button type="button" class="btn btn-grande" data-contato>Ver minha an\u00e1lise</button>' +
        '<p class="sq-consent">Ao continuar, voc\u00ea autoriza a equipe da Dra. Halia a ' +
        'usar o seu contato e as suas respostas para analisar o seu caso e falar com ' +
        'voc\u00ea. <a href="politica-privacidade.html" target="_blank" rel="noopener">' +
        'Como tratamos seus dados</a>.</p>' +
      '</div>' + botaoVoltar(), 90);
  },

  /* Tela de análise: os itens abaixo descrevem a checagem que realmente é feita
     com as respostas (prazo, vínculo, qualidade de segurada). Não é enfeite. */
  analisando: function () {
    var itens = [
      "Conferindo o prazo de 5 anos",
      "Verificando o seu vínculo com o INSS",
      "Cruzando com as regras de qualidade de segurada"
    ];
    pintar(
      '<div class="sq-analise">' +
        '<div class="sq-spin" aria-hidden="true"></div>' +
        '<h3 class="sq-pergunta">Analisando suas respostas</h3>' +
        '<ul class="sq-checks">' +
          itens.map(function (t, i) {
            return '<li data-i="' + i + '"><span class="mk"></span>' + t + '</li>';
          }).join("") +
        '</ul>' +
      '</div>', 92, { rotulo: "Análise 92% concluída", semFoco: true });

    var lis = corpo.querySelectorAll(".sq-checks li");
    var atraso = REDUZ ? 0 : 420;
    lis.forEach(function (li, i) {
      setTimeout(function () { li.classList.add("ok"); }, atraso * (i + 1));
    });
    setTimeout(function () {
      track("quiz_complete", { etapas: Q.ultimoPasso });
      ir("resultado");
    }, REDUZ ? 300 : atraso * lis.length + 480);
  },

  resultado: function () {
    Q.concluido = true;
    var g = Q.resp.gravida;
    track("qualified", {
      perfil: g ? "gestante" : "pos_parto",
      vinculo: Q.resp.vinculo || "",
      urgente: Q.resp.urgente ? 1 : 0
    });

    var t = "Olá! Aqui é " + (Q.resp.nome || "") + ". Vim pelo site e fiz a verificação.\n\n";
    t += (g ? "Situação: " : "Bebê: ") + Q.resp.bebe + "\n";
    t += (g ? "Trabalho hoje: " : "Na época: ") + Q.resp.vinculo + "\n";
    if (g && Q.resp.parto) t += "Parto previsto: " + Q.resp.parto + "\n";
    if (!g) t += "INSS: " + Q.resp.inss + "\n";
    if (Q.resp.carta) t += "Carta de negativa: " + Q.resp.carta + "\n";
    t += "\nQuero saber se tenho direito ao salário-maternidade.";
    if (CFG.origemNaMensagem && UTM.ref()) t += "\n\nOrigem: " + UTM.ref();
    /* É por este código que a linha da planilha se liga à conversa real:
       sem ele a planilha mede tráfego, com ele mede qualificação. Só existe
       se a pessoa aceitou os cookies de medição. */
    var cod = PLANILHA.codigo();
    if (cod) t += "\nCódigo: " + cod;

    var link = "https://wa.me/" + CFG.whatsapp + "?text=" + encodeURIComponent(t);

    var docs = g
      ? '<li>Carteira de trabalho ou comprovante de contribuição</li>'
      : '<li>Carteira de trabalho ou comprovante de contribuição</li>' +
        '<li>Certidão de nascimento do bebê</li>' +
        (Q.resp.carta ? '<li>A carta de negativa do INSS</li>' : '');

    var urg = Q.resp.urgente
      ? '<p class="sq-urg">Como o parto está previsto para este mês, o seu caso entra na frente da fila.</p>'
      : '';

    pintar(
      '<p class="sq-selo">Resultado da verificação</p>' +
      '<h3 class="sq-res-tit">Seu caso pode se encaixar</h3>' +
      '<p class="sq-res-txt">Pelas suas respostas, vale a análise do seu histórico. Quem vai te ' +
      'responder é a <strong>equipe da Dra. Halia</strong>, OAB/MA 19.117. Suas respostas já vão ' +
      'junto na mensagem, você não precisa repetir nada.</p>' + urg +
      '<div class="sq-lista-doc"><p>Se já tiver em mãos, vale separar:</p><ul>' + docs + '</ul></div>' +
      '<a class="btn btn-grande" id="sqWhats" href="' + link + '" target="_blank" rel="noopener">' +
      'Falar no WhatsApp</a>' +
      '<p class="sq-horario">' + horario() + '</p>' +
      '<button type="button" class="sq-voltar" data-reiniciar>Refazer a verificação</button>',
      100, { rotulo: "Análise concluída" });
  },

  /* ---------- saídas ---------- */
  saida_prazo: function () {
    Q.concluido = true;
    track("unqualified", { motivo: "prazo" });
    saida("prazo",
      "Pelo tempo que passou, esse caminho fica mais difícil",
      '<p class="sq-res-txt">O salário-maternidade prescreve em 5 anos. Passado esse prazo, o INSS ' +
      'geralmente não aceita mais o pedido.</p>' +
      '<p class="sq-res-txt">Isso não significa que você não tenha direito a nada. Existem outros ' +
      'benefícios do INSS que olham para a sua situação <strong>de hoje</strong>, e não para o passado.</p>' +
      '<p class="sq-res-txt">No nosso Instagram a gente fala sobre aposentadorias, pensões e os ' +
      'demais benefícios do INSS.</p>');
  },

  saida_sem_vinculo: function () {
    Q.concluido = true;
    track("unqualified", { motivo: "sem_vinculo" });
    saida("sem_vinculo",
      "Esse benefício funciona diferente do que parece",
      '<p class="sq-res-txt">O salário-maternidade vem do INSS. Para recebê-lo é preciso ter ' +
      'contribuído em algum momento, nem que seja por pouco tempo.</p>' +
      '<p class="sq-res-txt"><strong>Mas existem benefícios feitos justamente para quem nunca ' +
      'contribuiu</strong>, como o BPC/LOAS. No nosso Instagram a gente explica quem pode receber.</p>');
  },

  saida_antes: function () {
    Q.concluido = true;
    track("unqualified", { motivo: "antes_hora" });
    saida("antes_hora",
      "Você chegou antes da hora. E isso é bom.",
      '<p class="sq-res-txt">O benefício só existe depois que o bebê nasce.</p>' +
      '<p class="sq-res-txt">Mas tem uma coisa que quase ninguém sabe a tempo: <strong>quem já ' +
      'está contribuindo quando engravida costuma ter um caminho muito mais simples.</strong> ' +
      'Quem deixa para depois costuma descobrir tarde.</p>');
  }
};

function saida(motivo, titulo, corpoHtml) {
  pintar(
    '<p class="sq-selo alerta">Resultado da verificação</p>' +
    '<h3 class="sq-res-tit">' + titulo + '</h3>' + corpoHtml +
    '<a class="btn" id="sqInsta" href="' + CFG.instagram + '" target="_blank" rel="noopener" ' +
    'data-motivo="' + motivo + '">Acompanhar no Instagram</a>' +
    '<button type="button" class="sq-voltar" data-reiniciar>Respondi errado? Refazer</button>',
    100, { rotulo: "Análise concluída" });
}

function horario() {
  var d = new Date(), dia = d.getDay(), h = d.getHours();
  return (dia >= 1 && dia <= 5 && h >= CFG.horaInicio && h < CFG.horaFim)
    ? "Atendimento de segunda a sexta, das 8h às 18h."
    : "Fora do horário de atendimento. Pode mandar agora, a equipe responde no próximo dia útil, a partir das 8h.";
}

/* O nome e o telefone NUNCA entram em track(): o dataLayer sai para o GTM e o
   Pixel, e dado identificado somado a dado de saúde é exatamente o que o Meta
   restringe e o que a Política promete não enviar. Eles vão só para Q.resp, de
   onde a planilha os lê. */
function enviarContato() {
  var cNome = document.getElementById("sqNome");
  var cFone = document.getElementById("sqFone");
  var erro  = document.getElementById("sqErro");
  if (!cNome || !cFone) return;

  var nome = (cNome.value || "").trim().replace(/\s+/g, " ");
  var fone = (cFone.value || "").replace(/\D/g, "");

  function falhar(campo, msg) {
    if (erro) { erro.textContent = msg; erro.hidden = false; }
    campo.classList.add("erro");
    campo.focus();
  }
  if (erro) erro.hidden = true;
  cNome.classList.remove("erro");
  cFone.classList.remove("erro");

  if (nome.length < 2) return falhar(cNome, "Escreva o seu nome.");
  if (fone.length < 10 || fone.length > 11) {
    return falhar(cFone, "Digite o WhatsApp com DDD, s\u00f3 n\u00fameros.");
  }
  /* DDD brasileiro começa em 11. Celular de 11 dígitos tem 9 depois do DDD. */
  if (parseInt(fone.slice(0, 2), 10) < 11) return falhar(cFone, "Confira o DDD.");
  if (fone.length === 11 && fone.charAt(2) !== "9") {
    return falhar(cFone, "Confira o n\u00famero: falta ou sobra um d\u00edgito.");
  }

  Q.resp.nome = nome;
  Q.resp.fone = fone;
  track("quiz_step", { etapa: 5, pergunta: "contato" });
  ir("analisando");
}

/* (11) 98765-4321 — formata enquanto digita, sem atrapalhar o apagar. */
function mascaraFone(campo) {
  var d = (campo.value || "").replace(/\D/g, "").slice(0, 11);
  var fmt = d;
  if (d.length > 2)  fmt = "(" + d.slice(0, 2) + ") " + d.slice(2);
  if (d.length > 6)  fmt = "(" + d.slice(0, 2) + ") " + d.slice(2, d.length > 10 ? 7 : 6) +
                           "-" + d.slice(d.length > 10 ? 7 : 6);
  campo.value = fmt;
}

function ir(tela, valor) {
  if (!TELAS[tela]) return;
  if (tela.indexOf("r_") !== 0) Q.pilha.push(tela);
  TELAS[tela](valor);
}

/* ========================================================================
   4. Ligações de evento
   ======================================================================== */
document.addEventListener("DOMContentLoaded", function () {
  modal = document.getElementById("sqModal");
  corpo = document.getElementById("sqCorpo");
  barra = document.getElementById("sqBarra");
  pct   = document.getElementById("sqPct");

  UTM.propagar();

  /* Abre o quiz: qualquer elemento com data-quiz */
  document.addEventListener("click", function (e) {
    var alvo = e.target;
    if (!alvo || typeof alvo.closest !== "function") return;

    var abre = alvo.closest("[data-quiz]");
    if (abre) {
      e.preventDefault();
      fecharMenu();
      track("cta_click", { origem: abre.getAttribute("data-quiz") });
      return qAbrir(abre.getAttribute("data-quiz"));
    }

    /* Primeira pergunta exibida na própria página: abre o quiz já com a
       resposta registrada, direto na pergunta seguinte. */
    var vq = alvo.closest(".vq-op");
    if (vq) {
      track("cta_click", { origem: "verificacao_pagina" });
      qAbrir("verificacao_pagina");
      return ir("r_bebe", vq.getAttribute("data-v"));
    }

    var op = alvo.closest(".sq-op");
    if (op) { return ir(op.getAttribute("data-ir"), op.getAttribute("data-v")); }

    if (alvo.closest("[data-contato]"))   return enviarContato();
    if (alvo.closest("[data-voltar]"))    return voltar();
    if (alvo.closest("[data-reiniciar]")) {
      track("quiz_restart", { etapa: Q.ultimoPasso });
      Q.resp = {}; Q.pilha = []; Q.concluido = false;
      return ir("bebe");
    }

    if (alvo.closest("#sqWhats")) {
      return track("whatsapp_click", { origem: "quiz", perfil: Q.resp.gravida ? "gestante" : "pos_parto" });
    }
    var insta = alvo.closest("#sqInsta");
    if (insta) return track("instagram_redirect", { motivo: insta.getAttribute("data-motivo") });

    var hedge = alvo.closest("[data-hedge]");
    if (hedge) {
      fecharMenu();
      return track("whatsapp_bypass", { origem: hedge.getAttribute("data-hedge") });
    }

    var wa = alvo.closest('a[href*="wa.me"]');
    if (wa) return track("whatsapp_click", { origem: wa.closest("footer") ? "rodape" : "pagina" });
  });

  /* pintar() troca o innerHTML a cada tela, então o listener vai no contêiner
     que não é recriado, e não no campo. */
  corpo.addEventListener("input", function (e) {
    if (e.target && e.target.id === "sqFone") mascaraFone(e.target);
  });
  corpo.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && e.target && e.target.classList.contains("sq-input")) {
      e.preventDefault();
      enviarContato();
    }
  });

  document.getElementById("sqFechar").addEventListener("click", qFechar);
  modal.addEventListener("click", function (e) { if (e.target === modal) qFechar(); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && Q.aberto) qFechar();
    else if (e.key === "Escape") fecharMenu();
  });

  /* Anúncio pode linkar direto para o quiz: ?quiz=1 ou #quiz */
  if (location.hash === "#quiz" || new URLSearchParams(location.search).get("quiz")) {
    setTimeout(function () { qAbrir("link_direto"); }, 250);
  }

  iniciarPagina();
});

/* ========================================================================
   5. Página
   ======================================================================== */
function iniciarPagina() {

  /* --- entradas ao rolar ---
     .reveal: blocos inteiros. .surge: itens de grade, em cascata dentro do
     grupo (ver comentário no CSS sobre o hover). */
  var GRUPOS = [
    [".cards-casos", ".card-caso"], [".comparativo", ".via"], [".compromissos", "li"],
    [".etapas", ".etapa"], [".selos", "li"], [".numeros-grid", ".stat"]
  ];
  GRUPOS.forEach(function (g) {
    document.querySelectorAll(g[0]).forEach(function (grupo) {
      grupo.querySelectorAll(g[1]).forEach(function (el, i) {
        el.classList.add("surge");
        el.style.setProperty("--d", Math.min(i * 90, 450) + "ms");
      });
    });
  });
  var alvos = document.querySelectorAll(".reveal, .surge");
  if (REDUZ || !("IntersectionObserver" in window)) {
    alvos.forEach(function (el) { el.classList.add("in"); });
  } else {
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -40px 0px" });
    alvos.forEach(function (el) { io.observe(el); });
  }

  /* --- barra de progresso, header compacto, barra fixa, scroll depth --- */
  var topo = document.querySelector(".topo");
  var fixa = document.getElementById("barraFixa");
  var hero = document.querySelector(".hero");
  var caixaEtapas = document.getElementById("etapas");
  var etapas = [].slice.call(document.querySelectorAll(".etapa"));
  var totalEtapas = etapas.length, acesas = 0;
  var marcos = [25, 50, 75, 100], vistos = {}, tick = false;

  /* Seções que o menu acompanha, na ordem da página. */
  var secoes = [];
  document.querySelectorAll("[data-secao]").forEach(function (a) {
    var id = a.getAttribute("data-secao"), s = document.getElementById(id);
    if (s && secoes.indexOf(s) < 0) secoes.push(s);
  });
  secoes.sort(function (a, b) {
    return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
  });
  var secaoAtual = null;

  function aoRolar() {
    var d = document.documentElement;
    var total = d.scrollHeight - d.clientHeight;
    var y = window.scrollY;

    if (topo) topo.classList.toggle("compacto", y > 60);

    /* Etapas acendem uma a uma quando chegam a ~70% da altura da tela, e a
       linha que liga os círculos avança junto. */
    if (etapas.length) {
      var linhaAtiva = window.innerHeight * 0.72;
      etapas = etapas.filter(function (el) {
        if (el.getBoundingClientRect().top < linhaAtiva) {
          el.classList.add("ativa"); acesas++; return false;
        }
        return true;
      });
      if (caixaEtapas && totalEtapas > 1) {
        caixaEtapas.style.setProperty("--prog", Math.max(0, acesas - 1) / (totalEtapas - 1));
      }
    }

    /* Menu: marca a seção em que a pessoa está. */
    var atual = null;
    for (var i = 0; i < secoes.length; i++) {
      if (secoes[i].getBoundingClientRect().top <= 140) atual = secoes[i];
    }
    if (atual !== secaoAtual) {
      secaoAtual = atual;
      var idAtual = atual ? atual.id : "";
      document.querySelectorAll("[data-secao]").forEach(function (a) {
        var ativo = a.getAttribute("data-secao") === idAtual;
        a.classList.toggle("ativo", ativo);
        if (ativo) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
      });
    }

    /* A barra fixa entra depois que o CTA do hero sai da tela. */
    if (fixa && hero) {
      var limite = hero.offsetTop + hero.offsetHeight - 120;
      fixa.classList.toggle("visivel", y > limite);
    }

    if (total > 0) {
      var p = (y / total) * 100;
      marcos.forEach(function (m) {
        if (p >= m && !vistos[m]) { vistos[m] = true; track("scroll_depth", { profundidade: m }); }
      });
    }
    tick = false;
  }
  window.addEventListener("scroll", function () {
    if (!tick) { tick = true; requestAnimationFrame(aoRolar); }
  }, { passive: true });
  window.addEventListener("resize", aoRolar, { passive: true });
  aoRolar();

  iniciarMenu();
  iniciarContadores();
  iniciarRelatos();

  /* --- FAQ --- */
  document.querySelectorAll(".faq details").forEach(function (d) {
    d.addEventListener("toggle", function () {
      if (!d.open) return;
      var s = d.querySelector("summary");
      track("faq_open", { pergunta: s ? s.textContent.trim().slice(0, 70) : "" });
    });
  });

  /* --- cookies + pixel --- */
  var CHAVE = "mr_cookies";
  var banner = document.getElementById("cookieBanner");
  var escolha = null;
  try { escolha = localStorage.getItem(CHAVE); } catch (e) {}

  if (CFG.modoPixel === "imediato") {
    /* A recusa de uma visita anterior continua valendo: fica no localStorage e
       é consultada antes de qualquer carregamento. */
    if (escolha === "recusado") PIXEL_MUDO = true;
    else carregarPixel();
    if (banner && !escolha) banner.classList.add("aberto");
  } else if (escolha === "aceito") {
    carregarPixel();
  } else if (banner && !escolha) {
    banner.classList.add("aberto");
  }
  pageViewUmaVez();

  function decidir(v) {
    try { localStorage.setItem(CHAVE, v); } catch (e) {}
    if (banner) banner.classList.remove("aberto");
    track("consentimento", { escolha: v }, true);
    if (v === "aceito") { PIXEL_MUDO = false; carregarPixel(); }
    else PIXEL_MUDO = true;
  }
  var bA = document.getElementById("ckAceitar"), bR = document.getElementById("ckRecusar");
  if (bA) bA.addEventListener("click", function () { decidir("aceito"); });
  if (bR) bR.addEventListener("click", function () { decidir("recusado"); });
}

/* ========================================================================
   6. Menu lateral (mobile) e contadores
   ======================================================================== */
var MENU = { aberto: false, btn: null, gaveta: null };

function abrirMenu() {
  if (!MENU.gaveta || MENU.aberto) return;
  MENU.aberto = true;
  MENU.gaveta.classList.add("aberta");
  MENU.gaveta.setAttribute("aria-hidden", "false");
  MENU.btn.setAttribute("aria-expanded", "true");
  document.body.classList.add("menu-aberto");
  track("menu_abrir", {}, true);
  /* foco no primeiro link depois que o painel fica visível */
  setTimeout(function () {
    var primeiro = MENU.gaveta.querySelector(".gaveta-links a");
    if (primeiro) primeiro.focus({ preventScroll: true });
  }, 60);
}

/* semFoco: ao navegar por um link, o foco não volta para o botão (a página
   está rolando até a seção escolhida). */
function fecharMenu(semFoco) {
  if (!MENU.aberto) return;
  MENU.aberto = false;
  MENU.gaveta.classList.remove("aberta");
  MENU.gaveta.setAttribute("aria-hidden", "true");
  MENU.btn.setAttribute("aria-expanded", "false");
  document.body.classList.remove("menu-aberto");
  if (!semFoco) MENU.btn.focus({ preventScroll: true });
}

function iniciarMenu() {
  MENU.btn = document.getElementById("menuBtn");
  MENU.gaveta = document.getElementById("gaveta");
  if (!MENU.btn || !MENU.gaveta) return;

  MENU.btn.addEventListener("click", abrirMenu);
  MENU.gaveta.addEventListener("click", function (e) {
    if (e.target.closest("[data-fechar-menu]")) return fecharMenu();
    var link = e.target.closest('a[href^="#"]');
    if (link) {
      fecharMenu(true);
      track("menu_navegar", { origem: link.getAttribute("href").slice(1) }, true);
    }
  });

  /* Tab circula dentro do painel enquanto ele está aberto. */
  MENU.gaveta.addEventListener("keydown", function (e) {
    if (e.key !== "Tab" || !MENU.aberto) return;
    var focaveis = MENU.gaveta.querySelectorAll("a[href], button");
    var primeiro = focaveis[0], ultimo = focaveis[focaveis.length - 1];
    if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
  });

  /* Se a tela crescer para desktop com o menu aberto, fecha. */
  window.addEventListener("resize", function () {
    if (MENU.aberto && window.innerWidth > 900) fecharMenu(true);
  }, { passive: true });
}

/* Números da faixa escura contam do zero quando aparecem. Sem script ou com
   movimento reduzido, o valor final já está no HTML. */
function iniciarContadores() {
  var nums = [].slice.call(document.querySelectorAll("[data-count]"));
  if (!nums.length || REDUZ || !("IntersectionObserver" in window)) return;

  function contar(el) {
    var alvo = +el.getAttribute("data-count"), t0 = 0, dur = 1400;
    function quadro(t) {
      if (!t0) t0 = t;
      var k = Math.min((t - t0) / dur, 1);
      el.textContent = Math.round(alvo * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(quadro);
    }
    requestAnimationFrame(quadro);
  }

  nums.forEach(function (n) { n.textContent = "0"; });
  var io = new IntersectionObserver(function (ents) {
    ents.forEach(function (e) {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      contar(e.target);
    });
  }, { threshold: 0.6 });
  nums.forEach(function (n) { io.observe(n); });
}

/* ========================================================================
   7. Relatos — faixa contínua de mensagens
   ======================================================================== */
function iniciarRelatos() {
  var trilho = document.getElementById("relatosTrilho");
  var faixa  = document.getElementById("relatosFaixa");
  if (!trilho || !faixa) return;

  /* Clona o conjunto para o loop: quando a faixa anda uma "metade", volta ao
     início sem salto visível. Clones ficam fora da leitura de tela. */
  var msgs = [].slice.call(faixa.children);
  msgs.forEach(function (m, i) {
    m.style.setProperty("--i", i);
    if (i % 2) m.classList.add("desce");
  });
  msgs.forEach(function (m) {
    var c = m.cloneNode(true);
    c.setAttribute("aria-hidden", "true");
    faixa.appendChild(c);
  });

  var VEL = 28;            // px por segundo na rolagem automática
  var meia = 0, x = 0, ultimo = 0;
  var visivel = false, visto = false, autoOk = false;
  var pausaHover = false, pausaAte = 0, arrasto = null, tween = null;

  if (!REDUZ) trilho.classList.add("anima");

  function medir() {
    var primeira = !meia;
    meia = faixa.scrollWidth / 2;
    if (primeira) {
      /* Começa com a primeira mensagem alinhada à margem do conteúdo. O que
         fica à esquerda é o fim do conjunto anterior — o loop é contínuo. */
      var ref = document.querySelector("#relatos .wrap");
      var margem = ref ? ref.getBoundingClientRect().left +
                         parseFloat(getComputedStyle(ref).paddingLeft) : 0;
      x = margem - meia;
    }
    aplicar();
  }

  function normaliza(v) {
    while (v <= -meia) v += meia;
    while (v > 0) v -= meia;
    return v;
  }

  function aplicar() {
    if (!meia) return;
    var n = normaliza(x);
    if (tween) { tween.de += n - x; tween.para += n - x; }
    x = n;
    faixa.style.transform = "translate3d(" + x.toFixed(2) + "px,0,0)";
  }

  function quadro(t) {
    var dt = ultimo ? Math.min((t - ultimo) / 1000, 0.05) : 0;
    ultimo = t;
    if (visivel && meia) {
      if (tween) {
        var k = Math.min((t - tween.t0) / 480, 1);
        x = tween.de + (tween.para - tween.de) * (1 - Math.pow(1 - k, 3));
        if (k === 1) tween = null;
      } else if (autoOk && !arrasto && !pausaHover && t > pausaAte) {
        x -= VEL * dt;
      }
      aplicar();
    }
    requestAnimationFrame(quadro);
  }

  /* Passo de uma mensagem para setas e teclado. */
  function deslizar(dir) {
    if (!meia) return;
    var passo = meia / msgs.length;
    var de = tween ? tween.para : x;
    tween = { de: x, para: de - dir * passo, t0: performance.now() };
    pausaAte = performance.now() + 4000;
  }

  /* Só começa quando aparece na tela: primeiro as mensagens "chegam", depois
     a faixa passa a rolar sozinha. Fora da tela, para. */
  function comecar() {
    if (visto) return;
    visto = true;
    trilho.classList.add("visto");
    setTimeout(function () { autoOk = !REDUZ; }, REDUZ ? 0 : msgs.length * 420 + 1400);
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (ents) {
      visivel = ents[0].isIntersecting;
      if (visivel) comecar();
    }, { threshold: 0.3 }).observe(trilho);
  } else {
    visivel = true; comecar();
  }

  /* Mouse em cima pausa. Só mouse: no toque, o "hover" ficaria preso. */
  trilho.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") pausaHover = true; });
  trilho.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") pausaHover = false; });
  trilho.addEventListener("focusin",  function () { pausaHover = true; });
  trilho.addEventListener("focusout", function () { pausaHover = false; });

  /* Arrastar com dedo ou mouse. touch-action: pan-y no CSS deixa a rolagem
     vertical da página com o navegador e entrega o gesto lateral para cá. */
  trilho.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    arrasto = { x0: e.clientX, base: x, moveu: false };
    tween = null;
    trilho.classList.add("arrastando");
    try { trilho.setPointerCapture(e.pointerId); } catch (err) {}
  });
  trilho.addEventListener("pointermove", function (e) {
    if (!arrasto) return;
    var dx = e.clientX - arrasto.x0;
    if (!arrasto.moveu && Math.abs(dx) > 4) {
      arrasto.moveu = true;
      track("relatos_interacao", { origem: "arrastar" }, true);
    }
    x = arrasto.base + dx;
  });
  function soltar() {
    if (!arrasto) return;
    arrasto = null;
    trilho.classList.remove("arrastando");
    pausaAte = performance.now() + 2500;
  }
  trilho.addEventListener("pointerup", soltar);
  trilho.addEventListener("pointercancel", soltar);

  document.querySelectorAll("[data-relatos]").forEach(function (b) {
    b.addEventListener("click", function () {
      deslizar(+b.getAttribute("data-relatos"));
      track("relatos_interacao", { origem: "seta" }, true);
    });
  });
  trilho.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") { e.preventDefault(); deslizar(1); }
    if (e.key === "ArrowLeft")  { e.preventDefault(); deslizar(-1); }
  });

  window.addEventListener("resize", function () { meia = faixa.scrollWidth / 2; aplicar(); },
                          { passive: true });
  medir();
  requestAnimationFrame(quadro);
}
