/**
 * ==========================================================================
 * LP Salário-Maternidade — Dra. Halia Georgete Lima Pimenta · OAB/MA 19.117
 * Recebedor de leads da landing page → Google Planilhas
 * ==========================================================================
 *
 * Formato: igual ao da exportação de formulário nativo do Meta. Uma planilha
 * plana, uma linha por lead, uma coluna por pergunta, e dá para digitar nela.
 *
 * COMO INSTALAR (uma vez só)
 *
 *  1. Crie uma planilha nova no Google Planilhas.
 *  2. Nela: Extensões > Apps Script.
 *  3. Apague o conteúdo do editor e cole este arquivo inteiro.
 *  4. Troque o valor de SEGREDO abaixo por uma frase sua.
 *  5. Salve (Ctrl+S). Rode a função `configurar` uma vez. O Google vai pedir
 *     autorização: aceite.
 *  6. Implantar > Nova implantação > engrenagem > App da Web.
 *       Executar como.........: Eu
 *       Quem pode acessar.....: Qualquer pessoa
 *     Implantar. Copie a URL que termina em /exec.
 *  7. No script.js da LP, preencha CFG.planilha.url e CFG.planilha.token.
 *
 * DEPOIS DE QUALQUER ALTERAÇÃO NESTE ARQUIVO: Implantar > Gerenciar
 * implantações > lápis > Versão: Nova versão > Implantar. Salvar não basta —
 * sem nova versão a URL continua servindo o código antigo.
 *
 * ⚠️ DADO SENSÍVEL E IDENTIFICADO
 *
 * Esta planilha guarda nome, telefone e gravidez na mesma linha. É dado
 * pessoal sensível identificado (LGPD art. 5º, II). Na prática:
 *   · Nunca compartilhe por link. Só convite por e-mail, pessoa a pessoa.
 *   · Quem não atua nos casos não precisa de acesso.
 *   · O gatilho diário de limpeza é o que cumpre o prazo de descarte.
 * Ver POLITICA-REVISAO.md na raiz do projeto.
 */

/* ========================================================================
   Configuração
   ======================================================================== */

/** Precisa ser igual a CFG.planilha.token no script.js da LP.
 *  Não é segredo: está no JavaScript da página, qualquer visitante lê. Serve
 *  só para um robô que ache a URL não conseguir sujar a planilha. */
var SEGREDO = 'TROQUE-ESTE-VALOR';

/** Leads sem nada escrito na coluna Status são apagados depois disso.
 *  Espelha o "até 12 meses" que a Política promete para quem não contrata.
 *  Linha com Status preenchido fica. */
var RETENCAO_LEADS_DIAS = 365;

/** O log cru serve para depurar e para medir abandono. Prazo curto porque
 *  ninguém atende por ele. */
var RETENCAO_EVENTOS_DIAS = 60;

var ABA_LEADS   = 'Leads';
var ABA_RESUMO  = 'Resumo';
var ABA_EVENTOS = 'Eventos';

/* Cabeçalhos com o texto da pergunta, como o Meta faz: quem abre a planilha
   entende a coluna sem precisar de legenda. */
var CAB_LEADS = [
  'Data e hora',
  'Nome',
  'WhatsApp',
  'Quando o bebê nasceu ou vai nascer',
  'Situação de trabalho',
  'Quando é o parto',
  'Já pediu no INSS',
  'Tem a carta de negativa',
  'Falou no WhatsApp',
  'Origem',
  'Campanha',
  'Anúncio',
  'Dispositivo',
  'Código',
  'Status',
  'Observações'
];

/* Índices em Leads, 1-based. Mexer aqui exige mexer em CAB_LEADS e no Resumo. */
var L = {
  quando: 1, nome: 2, fone: 3,
  bebe: 4, vinculo: 5, parto: 6, inss: 7, carta: 8,
  falou: 9,
  origem: 10, campanha: 11, anuncio: 12, dispositivo: 13, codigo: 14,
  status: 15, obs: 16
};

/** Campo do payload -> coluna. A ordem é a do formulário. */
var CAMPOS = [
  ['nome',     L.nome],
  ['fone',     L.fone],
  ['situacao', L.bebe],
  ['vinculo',  L.vinculo],
  ['parto',    L.parto],
  ['inss',     L.inss],
  ['carta',    L.carta]
];

var CAB_EVENTOS = [
  'Quando', 'Código', 'Evento', 'Etapa', 'Progresso', 'Origem do clique',
  'utm_source', 'utm_campaign', 'utm_content', 'Dispositivo', 'Referrer',
  'Detalhe'
];

/** Opções da coluna Status, preenchida à mão. */
var STATUS_OPCOES = [
  'Novo',
  'Tentando contato',
  'Respondeu',
  'Qualificada',
  'Não tem direito',
  'Contratou',
  'Perdida'
];

/* ------------------------------------------------------------------------
   Limites de abuso

   O token viaja no JavaScript da pagina: qualquer visitante le. Ele nunca foi
   segredo de verdade, so uma tranca contra robo que tropece na URL. Quem
   quiser mandar lixo para ca vai conseguir — o que estes limites fazem e
   manter o estrago pequeno, barato e visivel.

   Vale lembrar o que esta exposto: estes endpoints so ESCREVEM. O doGet
   devolve a contagem de leads e nada mais. Token vazado nao le a planilha.

   Nenhum numero aqui atrapalha uso real: uma visita manda ~6 requisicoes com
   ~10 eventos, e o escritorio nao recebe 300 leads por dia.
   ------------------------------------------------------------------------ */
var MAX_CORPO      = 20000;  /* bytes do JSON recebido */
var MAX_EVENTOS    = 50;     /* eventos por requisicao */
var MAX_TEXTO      = 200;    /* caracteres por campo que vira celula */
var MAX_REQ_SESSAO = 60;     /* requisicoes por codigo de sessao, por hora */
var MAX_LEADS_DIA  = 300;    /* linhas novas na aba Leads, por dia */

/** Devolve a razao da recusa, ou null se o envio parece legitimo. */
function recusar(corpo, dados) {
  if (corpo.length > MAX_CORPO) return 'corpo grande';

  var sid = dados.sid;
  if (typeof sid !== 'string' || !/^[A-Z0-9]{4,12}$/.test(sid)) return 'sid invalido';

  var eventos = dados.eventos;
  if (eventos !== undefined && eventos !== null && !(eventos instanceof Array)) {
    return 'eventos invalidos';
  }
  if (eventos && eventos.length > MAX_EVENTOS) return 'eventos demais';

  if (dados.resp !== undefined && dados.resp !== null && typeof dados.resp !== 'object') {
    return 'resp invalido';
  }

  if (!limiteSessao(sid)) return 'limite de sessao';
  return null;
}

/** Janela deslizante grosseira: contem robo, nao contem gente determinada.
 *  CacheService nao e atomico, e uma corrida aqui custa uma requisicao a mais
 *  — o que nao importa. Cache fora do ar nunca derruba a coleta. */
function limiteSessao(sid) {
  try {
    var cache = CacheService.getScriptCache();
    var chave = 'req_' + sid;
    var n = parseInt(cache.get(chave), 10) || 0;
    if (n >= MAX_REQ_SESSAO) return false;
    cache.put(chave, String(n + 1), 3600);
  } catch (e) {}
  return true;
}

/** Teto diario de linhas NOVAS. Protege contra a noite em que alguem resolve
 *  encher a planilha: do teto em diante, lead novo e recusado e registrado em
 *  Falhas, enquanto lead ja existente continua sendo atualizado. */
function limiteDiarioLeads() {
  try {
    var props = PropertiesService.getScriptProperties();
    var chave = 'leads_' + Utilities.formatDate(
      new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    var n = parseInt(props.getProperty(chave), 10) || 0;
    if (n >= MAX_LEADS_DIA) return false;
    props.setProperty(chave, String(n + 1));
  } catch (e) {}
  return true;
}

/** Corta e desarma texto antes de ele virar celula.
 *
 *  O corte e obvio: ninguem responde o quiz com 4 mil caracteres, e celula
 *  gigante quebra a leitura da aba.
 *
 *  O apostrofo nao e. setValue('=IMPORTXML(...)') cria uma FORMULA, nao um
 *  texto — ou seja, quem controla o payload controla formula na planilha de
 *  outra pessoa. O apostrofo inicial forca texto e nao aparece na celula. */
function numero(v, min, max) {
  var n = Number(v);
  if (!isFinite(n)) return '';
  if (n < min || n > max) return '';
  return n;
}

/** Data vinda do payload. Relogio de visitante erra, e navegador adulterado
 *  mente: data invalida derruba o setValues inteiro, entao cai para agora.
 *  Tambem recusa data fora de uma janela sensata, para ninguem plantar lead
 *  em 1970 ou em 2200 e baguncar a ordenacao e o descarte. */
function quando(v) {
  var n = Number(v);
  var agora = Date.now();
  if (!isFinite(n) || n < agora - 7 * 86400000 || n > agora + 86400000) return new Date(agora);
  return new Date(n);
}

function sanear(v) {
  var s = String(v === null || v === undefined ? '' : v).trim();
  if (s.length > MAX_TEXTO) s = s.slice(0, MAX_TEXTO);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

/* ========================================================================
   Entrada
   ======================================================================== */

function doPost(e) {
  if (!e || !e.postData || !e.postData.contents) return devolver(false, 'sem corpo');

  var dados;
  try {
    dados = JSON.parse(e.postData.contents);
  } catch (err) {
    return devolver(false, 'json invalido');
  }

  if (dados.token !== SEGREDO) return devolver(false, 'token');

  var motivo = recusar(e.postData.contents, dados);
  if (motivo) return devolver(false, motivo);

  var eventos = dados.eventos || [];
  if (!eventos.length && !dados.resp) return devolver(true, 'nada a gravar');

  /* Sem o lock, dois visitantes simultâneos leem o mesmo getLastRow() e um
     sobrescreve a linha do outro. */
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
  } catch (err) {
    return devolver(false, 'ocupado');
  }

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    gravarEventos(ss, dados, eventos);
    gravarLead(ss, dados, eventos);
    return devolver(true, 'ok');
  } catch (err) {
    registrarFalha(err, e.postData.contents);
    return devolver(false, String(err));
  } finally {
    lock.releaseLock();
  }
}

/** Abrir a URL /exec no navegador cai aqui. Confere se está no ar. */
function doGet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var le = ss.getSheetByName(ABA_LEADS);
  return devolver(true, 'no ar', {
    configurado: !!le,
    leads: le ? Math.max(0, le.getLastRow() - 1) : 0,
    segredoTrocado: SEGREDO !== 'TROQUE-ESTE-VALOR'
  });
}

function devolver(ok, msg, extra) {
  var corpo = { ok: ok, msg: msg };
  if (extra) for (var k in extra) corpo[k] = extra[k];
  return ContentService
    .createTextOutput(JSON.stringify(corpo))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ========================================================================
   Leads
   ======================================================================== */

/**
 * Uma linha nasce quando a pessoa entrega nome e telefone, e não antes. É o
 * mesmo recorte do Meta: só existe lead quem enviou o formulário. Quem abre a
 * verificação e desiste no meio fica só no log de Eventos, que é onde se mede
 * abandono — não aqui, que é onde se atende gente.
 */
function gravarLead(ss, dados, eventos) {
  var codigo = dados.sid || '';
  if (!codigo) return;

  var resp = dados.resp || {};
  var aba = ss.getSheetByName(ABA_LEADS) || criarAba(ss, ABA_LEADS, CAB_LEADS);
  var linha = linhaDoLead(aba, codigo);

  /* Ainda sem contato: se a linha não existe, não há lead. Nada a fazer. */
  if (!linha && !(resp.nome && resp.fone)) return;

  if (!linha) {
    if (!limiteDiarioLeads()) {
      registrarFalha(new Error('teto diario de ' + MAX_LEADS_DIA +
        ' leads novos atingido'), codigo);
      return;
    }
    linha = aba.getLastRow() + 1;
    var nova = [];
    for (var i = 0; i < CAB_LEADS.length; i++) nova.push('');
    nova[L.quando - 1]      = quando(dados.t);
    nova[L.falou - 1]       = 'Não';
    nova[L.origem - 1]      = sanear(dados.utm_source);
    nova[L.campanha - 1]    = sanear(dados.utm_campaign);
    nova[L.anuncio - 1]     = sanear(dados.utm_content);
    nova[L.dispositivo - 1] = sanear(dados.disp);
    nova[L.codigo - 1]      = codigo;
    nova[L.status - 1]      = 'Novo';
    aba.getRange(linha, 1, 1, CAB_LEADS.length).setValues([nova]);
  }

  /* Só grava o que veio preenchido: um envio posterior sem `resp` (um
     whatsapp_click, por exemplo) não pode apagar resposta já registrada. */
  CAMPOS.forEach(function (par) {
    var valor = resp[par[0]];
    if (valor === undefined || valor === null || String(valor).trim() === '') return;
    aba.getRange(linha, par[1]).setValue(sanear(valor));
  });

  /* A única coisa do funil que fica aqui, porque muda o atendimento: a pessoa
     chegou a abrir a conversa, ou deu o telefone e sumiu? */
  var falou = eventos.some(function (ev) {
    return ev.e === 'whatsapp_click' || ev.e === 'whatsapp_bypass';
  });
  if (falou) aba.getRange(linha, L.falou).setValue('Sim');
}

/** Busca de baixo para cima: lead ativo está quase sempre nas últimas linhas. */
function linhaDoLead(aba, codigo) {
  var ultima = aba.getLastRow();
  if (ultima < 2) return 0;
  var col = aba.getRange(2, L.codigo, ultima - 1, 1).getValues();
  for (var i = col.length - 1; i >= 0; i--) {
    if (String(col[i][0]) === codigo) return i + 2;
  }
  return 0;
}

/* ========================================================================
   Log cru
   ======================================================================== */

function gravarEventos(ss, dados, eventos) {
  if (!eventos.length) return;
  var aba = ss.getSheetByName(ABA_EVENTOS) || criarAba(ss, ABA_EVENTOS, CAB_EVENTOS);

  var linhas = eventos.map(function (ev) {
    return [
      quando(ev.t || dados.t),
      sanear(dados.sid),
      sanear(ev.e),
      ev.etapa === undefined ? '' : numero(ev.etapa, 0, 99),
      ev.progresso === undefined ? '' : numero(ev.progresso, 0, 100) / 100,
      sanear(ev.origem),
      sanear(dados.utm_source),
      sanear(dados.utm_campaign),
      sanear(dados.utm_content),
      sanear(dados.disp),
      sanear(dados.ref),
      sanear(ev.detalhe)
    ];
  });

  aba.getRange(aba.getLastRow() + 1, 1, linhas.length, CAB_EVENTOS.length)
     .setValues(linhas);
}

function registrarFalha(err, corpo) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var aba = ss.getSheetByName('Falhas') ||
              criarAba(ss, 'Falhas', ['Quando', 'Erro', 'Corpo recebido']);
    aba.appendRow([new Date(), String(err), String(corpo).slice(0, 2000)]);
  } catch (e) { /* se nem isso der, não há o que fazer */ }
}

/* ========================================================================
   Separador de argumentos das fórmulas
   ======================================================================== */

/* Planilha em pt-BR usa ";" para separar argumentos; em en-US usa ",". Uma
   fórmula com o separador errado entra como #ERROR!. Em vez de adivinhar pela
   localidade, escrevemos "=SUM(1,2)" numa aba descartável e vemos se o Sheets
   devolve 3. Resposta empírica, vale para qualquer idioma.

   As fórmulas usam "|" onde vai o separador e passam por fx(). Dentro das
   strings de QUERY a vírgula é literal e precisa continuar vírgula — por isso
   o marcador, e não um replace geral. */

var _SEP = null;

function sep(ss) {
  if (_SEP) return _SEP;
  var aba = ss.insertSheet('__sep__' + Date.now());
  try {
    aba.getRange('A1').setFormula('=SUM(1,2)');
    SpreadsheetApp.flush();
    _SEP = aba.getRange('A1').getValue() === 3 ? ',' : ';';
  } catch (e) {
    _SEP = ';';
  } finally {
    ss.deleteSheet(aba);
  }
  return _SEP;
}

function fx(ss, formula) {
  return formula.replace(/\|/g, sep(ss));
}

/* ========================================================================
   Instalação
   ======================================================================== */

function configurar() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  removerAbasAntigas(ss);

  var le = ss.getSheetByName(ABA_LEADS)   || criarAba(ss, ABA_LEADS, CAB_LEADS);
  var ev = ss.getSheetByName(ABA_EVENTOS) || criarAba(ss, ABA_EVENTOS, CAB_EVENTOS);

  atualizarCabecalho(le, CAB_LEADS);
  atualizarCabecalho(ev, CAB_EVENTOS);

  le.getRange('A:A').setNumberFormat('dd/mm/yyyy hh:mm');
  /* Telefone como texto: senão o Sheets come o zero do DDD. */
  le.getRange('C:C').setNumberFormat('@');

  le.setColumnWidth(L.quando, 130);
  le.setColumnWidth(L.nome, 180);
  le.setColumnWidth(L.fone, 140);
  [L.bebe, L.vinculo, L.parto, L.inss, L.carta].forEach(function (c) {
    le.setColumnWidth(c, 185);
  });
  le.setColumnWidth(L.falou, 130);
  le.setColumnWidth(L.codigo, 80);
  le.setColumnWidth(L.status, 150);
  le.setColumnWidth(L.obs, 320);

  /* Nome, telefone e respostas são dado sensível identificado. A tarja existe
     para quem abrir a planilha perceber isso antes de clicar em compartilhar. */
  le.getRange(1, L.nome, 1, 7).setBackground('#7A3B3B');
  le.getRange(1, L.status, 1, 2).setBackground('#2F5D50');

  var regra = SpreadsheetApp.newDataValidation()
    .requireValueInList(STATUS_OPCOES, true)
    .setAllowInvalid(true)
    .setHelpText('Onde o atendimento parou.')
    .build();
  le.getRange(2, L.status, le.getMaxRows() - 1, 1).setDataValidation(regra);

  /* Filtro sobre a planilha inteira, não só o cabeçalho: é o que deixa
     ordenar por campanha ou esconder quem já foi atendido. createFilter()
     estoura se já existir um, e configurar() pode rodar de novo. */
  var filtroAtual = le.getFilter();
  if (filtroAtual) filtroAtual.remove();
  le.getRange(1, 1, le.getMaxRows(), CAB_LEADS.length).createFilter();

  ev.getRange('A:A').setNumberFormat('dd/mm/yyyy hh:mm:ss');
  ev.getRange('E:E').setNumberFormat('0%');
  ev.setColumnWidth(1, 150);

  montarResumo(ss);
  criarGatilhoLimpeza();
  removerAbaPadrao(ss);

  /* Leads primeiro: é a aba de trabalho. */
  ss.setActiveSheet(le);
  ss.moveActiveSheet(1);

  try {
    SpreadsheetApp.getUi().alert(
      'Pronto.\n\n' +
      'Leads  — uma linha por lead, com as respostas. É onde você trabalha.\n' +
      'Resumo — contagem das respostas e das campanhas.\n' +
      'Eventos — log cru, para depurar e medir abandono.\n\n' +
      (SEGREDO === 'TROQUE-ESTE-VALOR'
        ? 'ATENÇÃO: troque o valor de SEGREDO antes de implantar.'
        : 'Agora: Implantar > Nova implantação > App da Web.')
    );
  } catch (e) {
    /* getUi() não existe quando roda por gatilho. Não é erro. */
  }
}

/** Abas do formato anterior.
 *
 *  Painel sai sempre: era gerado por fórmula, não tinha dado de ninguém dentro.
 *  Sessoes só sai se estiver vazia — ali havia Status e Observações escritos à
 *  mão, e apagar isso sem avisar seria destruir trabalho de atendimento. */
function removerAbasAntigas(ss) {
  var painel = ss.getSheetByName('Painel');
  if (painel) ss.deleteSheet(painel);

  var sessoes = ss.getSheetByName('Sessoes');
  if (!sessoes) return;
  if (sessoes.getLastRow() > 1) {
    throw new Error('A aba "Sessoes" tem dados do formato antigo, possivelmente ' +
      'com Status e Observações preenchidos. Exporte o que interessa, apague as ' +
      'linhas de dados e rode configurar() de novo.');
  }
  ss.deleteSheet(sessoes);
}

/* Rodar configurar() de novo depois de o esquema mudar precisa reescrever o
   cabeçalho: criarAba() só roda quando a aba não existe. Só com a aba vazia —
   com dados no esquema antigo, renomear coluna não move o dado, e
   transformaria a planilha numa mentira silenciosa. */
function atualizarCabecalho(aba, cab) {
  if (!aba) return;

  if (aba.getLastRow() > 1) {
    var atual = aba.getRange(1, 1, 1, aba.getLastColumn()).getValues()[0].join('|');
    if (atual !== cab.join('|')) {
      throw new Error('A aba "' + aba.getName() + '" tem dados no esquema antigo. ' +
        'Exporte o que interessa, apague as linhas de dados e rode configurar() de novo.');
    }
    return;
  }

  aba.getRange(1, 1, 1, cab.length).setValues([cab])
     .setFontWeight('bold').setBackground('#1C1C20').setFontColor('#FFFFFF');
  aba.setFrozenRows(1);
}

function criarAba(ss, nome, cabecalho) {
  var aba = ss.insertSheet(nome);
  aba.getRange(1, 1, 1, cabecalho.length)
     .setValues([cabecalho])
     .setFontWeight('bold')
     .setBackground('#1C1C20')
     .setFontColor('#FFFFFF');
  aba.setFrozenRows(1);
  return aba;
}

function removerAbaPadrao(ss) {
  ['Sheet1', 'Planilha1', 'Página1'].forEach(function (n) {
    var a = ss.getSheetByName(n);
    if (a && ss.getSheets().length > 1 && a.getLastRow() === 0) ss.deleteSheet(a);
  });
}

/* ========================================================================
   Resumo
   ======================================================================== */

/** Contagem por resposta, que é o "mensurar" do pedido. Tudo por fórmula:
 *  atualiza sozinho e dá para editar sem mexer em código.
 *
 *  Cada bloco QUERY cresce para baixo conforme aparecem respostas novas, então
 *  eles ficam em grupos de colunas separados. Empilhados, um cresceria por
 *  cima do outro e o Sheets devolveria #REF!. */
function montarResumo(ss) {
  var r = ss.getSheetByName(ABA_RESUMO);
  if (r) ss.deleteSheet(r);
  r = ss.insertSheet(ABA_RESUMO, 1);

  var T = ABA_LEADS + '!';

  var topo = [
    ['TOTAIS', ''],
    ['Leads recebidos', '=COUNTA(' + T + '$N$2:$N)'],
    ['Falaram no WhatsApp', '=COUNTIF(' + T + '$I$2:$I|"Sim")'],
    ['Deram o contato e não falaram', '=COUNTIF(' + T + '$I$2:$I|"Não")'],
    ['Contrataram', '=COUNTIF(' + T + '$O$2:$O|"Contratou")'],
    ['Lead → conversa', '=IFERROR(B3/B2|0)'],
    ['Lead → contratação', '=IFERROR(B5/B2|0)'],
    ['', ''],
    ['ABANDONO (log de Eventos)', ''],
    ['Abriram a verificação', '=COUNTIF(Eventos!$C$2:$C|"quiz_start")'],
    ['Viraram lead', '=B2'],
    ['Abriu → virou lead', '=IFERROR(B2/B10|0)']
  ].map(function (par) {
    return [par[0], par[1] ? fx(ss, par[1]) : ''];
  });

  r.getRange(1, 1, topo.length, 2).setValues(topo);
  [1, 9].forEach(function (l) {
    r.getRange(l, 1, 1, 2)
     .setFontWeight('bold').setBackground('#1C1C20').setFontColor('#FFFFFF');
  });
  [6, 7, 12].forEach(function (l) { r.getRange(l, 2).setNumberFormat('0.0%'); });
  r.setColumnWidth(1, 250);
  r.setColumnWidth(2, 90);

  /* Uma contagem por pergunta do formulário, com o texto da pergunta no topo. */
  var perguntas = [
    ['D1', 'D', CAB_LEADS[L.bebe - 1]],
    ['G1', 'E', CAB_LEADS[L.vinculo - 1]],
    ['J1', 'F', CAB_LEADS[L.parto - 1]],
    ['M1', 'G', CAB_LEADS[L.inss - 1]],
    ['P1', 'H', CAB_LEADS[L.carta - 1]]
  ];
  perguntas.forEach(function (p) {
    bloco(ss, r, p[0], p[2],
      '=IFERROR(QUERY(' + T + p[1] + '2:' + p[1] + '|' +
      '"select Col1, count(Col1) where Col1 is not null ' +
      'group by Col1 order by count(Col1) desc ' +
      'label Col1 \'Resposta\', count(Col1) \'Leads\'"|0)|"sem dados")');
  });

  bloco(ss, r, 'D20', 'Por campanha',
    '=IFERROR(QUERY(' + T + 'J2:K|' +
    '"select Col1, Col2, count(Col1) where Col1 is not null ' +
    'group by Col1, Col2 order by count(Col1) desc ' +
    'label Col1 \'Origem\', Col2 \'Campanha\', count(Col1) \'Leads\'"|0)|"sem dados")', 3);

  bloco(ss, r, 'I20', 'Por anúncio',
    '=IFERROR(QUERY(' + T + 'L2:L|' +
    '"select Col1, count(Col1) where Col1 is not null ' +
    'group by Col1 order by count(Col1) desc ' +
    'label Col1 \'Anúncio\', count(Col1) \'Leads\'"|0)|"sem dados")');

  bloco(ss, r, 'M20', 'Situação do atendimento',
    '=IFERROR(QUERY(' + T + 'O2:O|' +
    '"select Col1, count(Col1) where Col1 is not null ' +
    'group by Col1 order by count(Col1) desc ' +
    'label Col1 \'Status\', count(Col1) \'Leads\'"|0)|"sem dados")');

  [4, 7, 10, 13, 16].forEach(function (c) { r.setColumnWidth(c, 200); });
  r.setFrozenRows(1);
}

function bloco(ss, aba, celula, titulo, formula, largura) {
  largura = largura || 2;
  var cel = aba.getRange(celula);
  var l = cel.getRow(), c = cel.getColumn();
  aba.getRange(l, c, 1, largura)
     .setBackground('#1C1C20').setFontColor('#FFFFFF').setFontWeight('bold');
  aba.getRange(l, c).setValue(titulo);
  aba.getRange(l + 1, c).setFormula(fx(ss, formula));
  aba.getRange(l + 1, c, 1, largura).setFontWeight('bold');
}

/* ========================================================================
   Retenção
   ======================================================================== */

function criarGatilhoLimpeza() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'limparAntigos') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('limparAntigos').timeBased().everyDays(1).atHour(4).create();
}

function limparAntigos() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  limparBloco(ss.getSheetByName(ABA_EVENTOS), RETENCAO_EVENTOS_DIAS);
  limparLeads(ss.getSheetByName(ABA_LEADS), RETENCAO_LEADS_DIAS);
  limparContadores();
}

/** O teto diario grava uma propriedade por dia. Sem isto elas se acumulam
 *  para sempre, e a cota de Properties do projeto e finita. */
function limparContadores() {
  try {
    var props = PropertiesService.getScriptProperties();
    var todas = props.getProperties();
    var limite = Utilities.formatDate(
      new Date(Date.now() - 7 * 86400000), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    Object.keys(todas).forEach(function (k) {
      if (k.indexOf('leads_') === 0 && k.slice(6) < limite) props.deleteProperty(k);
    });
  } catch (e) {}
}

/** Eventos entram sempre em ordem, então o que vence está no topo: dá para
 *  apagar o bloco inteiro de uma vez. Linha por linha estouraria o limite de
 *  6 minutos do Apps Script com volume alto. */
function limparBloco(aba, dias) {
  if (!aba || aba.getLastRow() < 2) return;
  var limite = Date.now() - dias * 86400000;
  var datas = aba.getRange(2, 1, aba.getLastRow() - 1, 1).getValues();

  var quantas = 0;
  for (var i = 0; i < datas.length; i++) {
    var d = datas[i][0];
    if (d instanceof Date && d.getTime() < limite) quantas++;
    else break;
  }
  if (quantas) aba.deleteRows(2, quantas);
}

/** Lead com Status preenchido (diferente de "Novo") fica: virou atendimento. */
function limparLeads(aba, dias) {
  if (!aba || aba.getLastRow() < 2) return;

  var limite = Date.now() - dias * 86400000;
  var dados = aba.getRange(2, 1, aba.getLastRow() - 1, L.status).getValues();

  /* De baixo para cima: apagar linha muda o índice do que vem depois. */
  for (var i = dados.length - 1; i >= 0; i--) {
    var d = dados[i][0];
    if (!(d instanceof Date) || d.getTime() >= limite) continue;
    var st = String(dados[i][L.status - 1] || '').trim();
    if (st && st !== 'Novo') continue;
    aba.deleteRow(i + 2);
  }
}

/* ========================================================================
   Teste
   ======================================================================== */

/** Roda daqui mesmo, sem a LP, para ver se a planilha recebe direito.
 *  Depois apague a linha de teste à mão. */
function testar() {
  var corpo = JSON.stringify({
    token: SEGREDO,
    sid: 'TESTE1',
    t: Date.now(),
    disp: 'mobile',
    ref: '(teste)',
    utm_source: 'meta',
    utm_campaign: 'instalacao',
    utm_content: 'criativo_teste',
    resp: {
      nome: 'Teste da Silva',
      fone: '11987654321',
      situacao: 'estou grávida',
      vinculo: 'carteira assinada',
      parto: 'neste mês'
    },
    eventos: [
      { e: 'quiz_start',     t: Date.now(), origem: 'hero' },
      { e: 'quiz_complete',  t: Date.now(), progresso: 100 },
      { e: 'whatsapp_click', t: Date.now(), origem: 'quiz' }
    ]
  });
  Logger.log(doPost({ postData: { contents: corpo } }).getContent());
}
