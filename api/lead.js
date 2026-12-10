/* ------------------------------------------------------------------------
   /api/lead — repassa a gravacao de lead ao Apps Script, pondo o token.

   Por que existe: num site estatico o token tem de estar no script.js, que
   todo visitante baixa. Aqui ele vive em variavel de ambiente da Vercel. O
   navegador posta para /api/lead sem token nenhum, e esta funcao acrescenta
   o token antes de repassar.

   O que isso resolve de verdade:
   - a URL /exec e o token saem do codigo publico;
   - rotacionar o token deixa de exigir deploy do site;
   - abre o caminho para a API de Conversoes do Meta, que exige servidor.

   O que isso NAO resolve: /api/lead continua aberto a quem quiser postar.
   Origin se falsifica fora do navegador. Quem segura abuso continua sendo o
   Codigo.gs — limite por sessao, teto diario, saneacao de celula.

   Variaveis de ambiente (Vercel > Settings > Environment Variables):
     LEAD_URL    a URL /exec da implantacao do Apps Script
     LEAD_TOKEN  o mesmo valor de SEGREDO no Codigo.gs

   Sem as duas, a funcao responde 503 e nao envia nada — a LP continua
   funcionando, so nao grava. GET /api/lead diz se estao configuradas, sem
   revelar valor nenhum.
   ------------------------------------------------------------------------ */

var MAX_CORPO = 20000;   /* bytes; o mesmo teto do Codigo.gs */
var TIMEOUT   = 8000;    /* ms; o limite do plano Hobby e 10s */

/* O corpo cru, em texto. A Vercel pode ja ter consumido o stream: quando isso
   acontece o resultado esta em req.body, e ler o stream de novo daria vazio. */
function corpoBruto(req) {
  var b = req.body;
  if (typeof b === 'string' || Buffer.isBuffer(b) || (b && typeof b === 'object')) {
    var pronto = typeof b === 'string' ? b
               : Buffer.isBuffer(b)    ? b.toString('utf8')
               : JSON.stringify(b);
    /* O teto vale tambem neste caminho: se a plataforma ja entregou o corpo
       pronto, o stream nunca passa pelo corte la embaixo. */
    return Promise.resolve(Buffer.byteLength(pronto) > MAX_CORPO ? null : pronto);
  }

  return new Promise(function (ok, erro) {
    var partes = [], total = 0, demais = false;
    req.on('data', function (p) {
      if (demais) return;
      total += p.length;
      /* Corta no teto em vez de acumular: o custo de um corpo gigante nao
         pode ficar com a gente. Concatenar Buffer, nao string — cortar texto
         no meio de um caractere multibyte corromperia o JSON. */
      if (total > MAX_CORPO) { demais = true; partes = null; return; }
      partes.push(p);
    });
    req.on('end',   function () { ok(demais ? null : Buffer.concat(partes).toString('utf8')); });
    req.on('error', erro);
  });
}

/* Barra post cross-site vindo de navegador. Nao e defesa forte: fora do
   navegador o cabecalho se omite ou se inventa. Origin ausente passa de
   proposito — em requisicao de mesma origem alguns navegadores nao o mandam,
   e barrar ai derrubaria trafego legitimo. */
function mesmaOrigem(req) {
  var host = req.headers['x-forwarded-host'] || req.headers.host || '';
  var o    = req.headers.origin || req.headers.referer || '';
  if (!o) return true;
  try { return new URL(o).host === host; } catch (e) { return false; }
}

module.exports = async function (req, res) {
  res.setHeader('Cache-Control', 'no-store');

  var url   = process.env.LEAD_URL   || '';
  var token = process.env.LEAD_TOKEN || '';

  if (req.method === 'GET') {
    return res.status(200).json({
      ok: true,
      configurado: !!(url && token),
      destino: url ? new URL(url).host : null
    });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, GET');
    return res.status(405).end();
  }

  if (!url || !token) {
    console.error('lead: LEAD_URL ou LEAD_TOKEN ausente no ambiente');
    return res.status(503).end();
  }

  if (!mesmaOrigem(req)) return res.status(403).end();

  var bruto;
  try { bruto = await corpoBruto(req); } catch (e) { return res.status(400).end(); }
  if (bruto === null)  return res.status(413).end();
  if (!bruto)          return res.status(400).end();

  var dados;
  try { dados = JSON.parse(bruto); } catch (e) { return res.status(400).end(); }
  if (!dados || typeof dados !== 'object' || dados instanceof Array) {
    return res.status(400).end();
  }

  /* O token do cliente, se vier, e ignorado: quem manda e o ambiente. */
  dados.token = token;

  var corta = typeof AbortController !== 'undefined' ? new AbortController() : null;
  var relogio = corta ? setTimeout(function () { corta.abort(); }, TIMEOUT) : null;

  try {
    /* text/plain pelo mesmo motivo do navegador: o Apps Script nao responde
       OPTIONS. O 302 para googleusercontent.com e esperado — o fetch o segue
       como GET e e assim que a resposta do doPost chega. */
    var r = await fetch(url, {
      method:   'POST',
      body:     JSON.stringify(dados),
      headers:  { 'Content-Type': 'text/plain;charset=UTF-8' },
      redirect: 'follow',
      signal:   corta ? corta.signal : undefined
    });

    var texto = await r.text();
    var resp  = null;
    try { resp = JSON.parse(texto); } catch (e) {}

    /* 502 quando o Apps Script recusou: o navegador ignora o status (o envio
       e sendBeacon), mas a falha aparece nos logs e nas metricas da Vercel em
       vez de desaparecer. */
    if (!r.ok || !resp || resp.ok !== true) {
      console.error('lead: apps script recusou', r.status, texto.slice(0, 300));
      return res.status(502).end();
    }
    return res.status(204).end();
  } catch (e) {
    console.error('lead: falha ao repassar', String(e));
    return res.status(502).end();
  } finally {
    if (relogio) clearTimeout(relogio);
  }
};
