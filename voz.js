// Interpreta uma frase falada ou digitada e devolve os campos do lançamento.
// Ex.: "conta de luz 210 reais dia 15" -> {desc:"Conta de luz", cat:"Contas", valor:210, venc:"2026-12-15", tipo:"despesa"}

const sem = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SEMANA = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };

const NUM = {
  zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
  dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17,
  dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70,
  oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, quatrocentos: 400,
  quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900
};

// Categorias por palavra-chave (sem acento).
const CATS = [
  ['Alimentação', 'mercado supermercado feira padaria acougue hortifruti restaurante lanche lanchonete ifood almoco jantar comida pizza hamburguer cafe delivery'],
  ['Moradia', 'aluguel condominio iptu reforma moveis diarista faxina'],
  ['Contas', 'luz energia agua internet gas telefone celular net claro vivo tim oi sabesp enel conta'],
  ['Transporte', 'uber 99 taxi gasolina combustivel etanol onibus metro estacionamento pedagio carro moto ipva oficina mecanico seguro'],
  ['Saúde', 'farmacia remedio medico consulta exame dentista academia hospital plano psicologo terapia'],
  ['Educação', 'escola curso faculdade livro livros mensalidade material apostila ingles'],
  ['Cartão', 'cartao fatura nubank credito'],
  ['Lazer', 'cinema netflix spotify streaming bar show viagem passeio jogo festa disney prime hbo'],
  ['Compras', 'roupa roupas sapato tenis shopping presente loja amazon shopee mercadolivre notebook computador geladeira fogao tv televisao maquina sofa cama colchao eletro iphone'],
  ['Pets', 'pet racao veterinario petshop'],
  ['Trabalho', 'salario pagamento holerite'],
  ['Extra', 'freela freelance bico extra venda vendi comissao bonus']
];
const RECEITA = /\b(receita|recebi|receber|recebimento|ganhei|entrada|salario|freela|freelance|vendi|reembolso|pix recebido)\b/;
const PAGO = /\b(paguei|pago|paga|ja paguei|quitei|quitado|recebi|recebido|ja recebi)\b/;

// "mil e novecentos e cinquenta" -> 1950
function palavrasParaNumero(txt) {
  const t = txt.split(/\s+/).filter(w => w && w !== 'e');
  if (!t.length) return null;
  let total = 0, atual = 0, ok = false;
  for (const w of t) {
    if (w === 'mil') { total += (atual || 1) * 1000; atual = 0; ok = true; }
    else if (w in NUM) { atual += NUM[w]; ok = true; }
    else return null;
  }
  return ok ? total + atual : null;
}

function numeroBR(s) {
  s = s.replace(/\s/g, '');
  if (/,\d{1,2}$/.test(s)) return parseFloat(s.replace(/\./g, '').replace(',', '.'));
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return parseFloat(s.replace(/\./g, ''));
  return parseFloat(s.replace(',', '.'));
}

export function interpretar(frase, { hoje = new Date(), baseYm = null, categorias = [], contas = [] } = {}) {
  const original = String(frase || '').trim();
  let t = ' ' + sem(original).replace(/[!?;]/g, ' ').replace(/\s+/g, ' ') + ' ';
  const out = { tipo: 'despesa', desc: '', cat: '', valor: null, venc: null, pago: false };
  const tira = re => { t = t.replace(re, ' '); };
  const h0 = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const [by, bm] = (baseYm || ymd(h0).slice(0, 7)).split('-').map(Number);

  // "2 mil e 500" -> 2500
  t = t.replace(/\b(\d+)\s*mil(?:\s+e\s+(\d+))?\b/g, (_, a, b) => String(+a * 1000 + (+b || 0)));
  // números por extenso -> dígitos ("cinquenta reais" -> "50 reais")
  const W = '(?:' + [...Object.keys(NUM), 'mil'].join('|') + ')';
  t = t.replace(new RegExp('\\b' + W + '(?:\\s+(?:e\\s+)?' + W + ')*\\b', 'g'), m => {
    const n = palavrasParaNumero(m); return n == null ? m : String(n);
  });
  // "2000 e 300" (misto de dígitos e extenso) -> 2300
  t = t.replace(/\b(\d+000) e (\d{1,3})\b/g, (_, a, b) => String(+a + +b));

  // parcelas: "em 10x", "10 vezes de 300", "parcelado em 12", "12 parcelas"
  const VALP = '(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:[,.]\\d{1,2})?)';
  let mp = t.match(new RegExp('\\b(?:parcelad[oa] )?(?:em )?(\\d{1,2}) ?(?:x|vezes|parcelas)(?: sem juros| com juros)?(?: de (?:r\\$ ?)?' + VALP + '(?: reais)?)?\\b'))
    || t.match(/\bparcelad[oa] em (\d{1,2})\b()/);
  if (mp && +mp[1] >= 2 && +mp[1] <= 60) {
    out.parcelas = +mp[1];
    if (mp[2]) { out.valor = numeroBR(mp[2]); out.valorDaParcela = true; }
    t = t.replace(mp[0], ' ');
  }
  tira(/\b(parcelado|parcelada|sem juros|com juros|no cartao de credito|no credito)\b/g);

  // tipo e pago
  if (RECEITA.test(t)) out.tipo = 'receita';
  if (PAGO.test(t)) out.pago = true;
  tira(/\b(despesa|receita|uma despesa|uma receita)\b/g);

  // ----- data -----
  const setData = d => { if (!out.venc) out.venc = ymd(d); };
  const mesIdx = m => MESES.indexOf(m);
  const MES_RE = '(' + MESES.join('|') + ')';
  let m;
  if ((m = t.match(/\bdepois de amanha\b/))) { setData(new Date(h0.getTime() + 2 * 864e5)); tira(m[0]); }
  if ((m = t.match(/\b(hoje)\b/))) { setData(h0); tira(/\bhoje\b/); }
  if ((m = t.match(/\b(amanha)\b/))) { setData(new Date(h0.getTime() + 864e5)); tira(/\bamanha\b/); }
  if ((m = t.match(/\b(ontem)\b/))) { setData(new Date(h0.getTime() - 864e5)); tira(/\bontem\b/); }
  if ((m = t.match(/\bdaqui (?:a )?(\d{1,3}) dias?\b/))) { setData(new Date(h0.getTime() + +m[1] * 864e5)); tira(m[0]); }
  // 15/12 ou 15/12/2026
  if ((m = t.match(/\b(\d{1,2})[\/\-.](\d{1,2})(?:[\/\-.](\d{2,4}))?\b/))) {
    const y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : by;
    if (+m[2] >= 1 && +m[2] <= 12) { setData(new Date(y, +m[2] - 1, Math.min(+m[1], 31))); tira(m[0]); }
  }
  // dia 15 (de dezembro) (de 2027) | 15 de dezembro
  const proxMes = /\b(mes que vem|proximo mes)\b/.test(t);
  tira(/\b(do |no )?(mes que vem|proximo mes)\b/);
  if ((m = t.match(new RegExp('\\b(?:(?:no |todo )?dia )?(\\d{1,2}) de ' + MES_RE + '(?: de (\\d{4}))?\\b')))) {
    const mi = mesIdx(m[2]); let y = m[3] ? +m[3] : by;
    if (!m[3] && mi + 1 < bm - 6) y++; // "5 de janeiro" dito em dezembro -> ano seguinte
    setData(new Date(y, mi, +m[1])); tira(m[0]);
  }
  if ((m = t.match(/\b(?:(?:no|todo|com vencimento|vencimento|vence|vencendo)\s+)?(?:(?:no|para o|pro)\s+)?dia (\d{1,2})\b/))) {
    let y = by, mo = bm - 1; if (proxMes) { mo++; if (mo > 11) { mo = 0; y++; } }
    setData(new Date(y, mo, Math.min(+m[1], new Date(y, mo + 1, 0).getDate()))); tira(m[0]);
  }
  if ((m = t.match(/\b(?:na |no |nesta |neste |proxima |proximo )?(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:[ -]feira)?(?: que vem)?\b/))) {
    const alvo = SEMANA[m[1]]; let d = (alvo - h0.getDay() + 7) % 7;
    setData(new Date(h0.getTime() + d * 864e5)); tira(m[0]);
  }
  tira(/\b(com vencimento|vencimento|vence|venceu|vencendo|que vence|pra pagar|para pagar|a pagar)\b/g);

  // ----- valor -----
  const VAL = '(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:[,.]\\d{1,2})?)';
  const tentativas = [
    new RegExp('r\\$\\s*' + VAL),
    new RegExp('\\b' + VAL + '\\s*(?:reais|real|conto|contos|pila|pilas)(?:\\s+e\\s+(\\d{1,2})\\s*centavos?)?'),
    new RegExp('\\b(?:valor|de|por|custou|deu|foi)\\s+(?:de\\s+)?' + VAL + '\\b'),
    new RegExp('\\b' + VAL + '\\b')
  ];
  for (const re of out.valor ? [] : tentativas) {
    if ((m = t.match(re))) {
      out.valor = Math.round((numeroBR(m[1]) + (m[2] ? +m[2] / 100 : 0)) * 100) / 100;
      // mantém a palavra "de" quando ela faz parte da descrição ("conta de 210")
      t = t.replace(m[0], /^(de|por|foi|deu|custou|valor)\s/.test(m[0]) ? ' ' : ' ');
      break;
    }
  }
  tira(/\b(reais|real|centavos?|conto|contos|pila|pilas)\b/g);

  // ----- contas (bancos) e transferência -----
  // contas: [{id, nome}]. Acha os nomes citados na frase, na ordem em que aparecem.
  const achadas = [];
  for (const c of contas) {
    const n = sem(String(c.nome || '')).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!n) continue;
    const re = new RegExp('\\b(?:(do|da|de|dos|das|no|na|pelo|pela|com o|com a|com|pro|pra|para o|para a|para|pro o) )?' + n.replace(/ /g, '\\s+') + '\\b');
    const mm = t.match(re);
    if (mm) achadas.push({ id: c.id, pos: mm.index, prep: mm[1] || '', txt: mm[0], len: n.length });
  }
  // nomes contidos em outros ("Itaú" e "Itaú Poupança"): fica o mais longo
  const contasAchadas = achadas.filter(a => !achadas.some(b => b !== a && b.len > a.len && b.pos <= a.pos && b.pos + b.txt.length >= a.pos + a.txt.length)).sort((a, b) => a.pos - b.pos);
  const TRANSF = /\b(transferi|transferir|transfere|transferencia|transferindo|passei|passar|mandei|mandar|enviei|enviar|movi|mover|guardei|guardar|apliquei|aplicar|resgatei|resgatar)\b/;
  if (contasAchadas.length >= 2 && (TRANSF.test(t) || /^(de|do|da)$/.test(contasAchadas[0].prep))) {
    const destino = contasAchadas.find(a => /^(pro|pra|para)/.test(a.prep)) || contasAchadas[1];
    const origem = contasAchadas.find(a => a !== destino && /^(do|da|de|dos|das)$/.test(a.prep)) || contasAchadas.find(a => a !== destino);
    out.tipo = 'transferencia'; out.de = origem.id; out.para = destino.id; out.cat = '';
    out.pago = /\b(transferi|passei|mandei|enviei|movi|guardei|apliquei|resgatei)\b/.test(t) || out.pago;
    for (const a of [origem, destino]) t = t.replace(a.txt, ' ');
    tira(/\b(transferi|transferir|transfere|transferencia|transferindo|passei|passar|mandei|mandar|enviei|enviar|movi|mover|guardei|guardar|apliquei|aplicar|resgatei|resgatar|uma|um|de|do|da)\b/g);
    let d = t.replace(/\s+/g, ' ').trim().replace(/^(pra|para|pro|de|do|da|no|na|e|o|a)\s+/, '').replace(/\s+(pra|para|pro|de|do|da|no|na|e|o|a)$/, '').trim();
    out.desc = d ? d.charAt(0).toUpperCase() + d.slice(1) : 'Transferência';
    out.faltando = ['valor', 'venc'].filter(k => !out[k]);
    return out;
  }
  if (contasAchadas.length) { out.conta = contasAchadas[0].id; t = t.replace(contasAchadas[0].txt, ' '); }

  // ----- categoria -----
  if ((m = t.match(/\bcategoria\s+([a-z0-9]+(?:\s+[a-z0-9]+)?)\b/))) {
    const nome = m[1].trim();
    const exist = categorias.find(c => sem(c) === nome || sem(c).startsWith(nome));
    out.cat = exist || nome.replace(/\b\w/g, c => c.toUpperCase());
    tira(m[0]);
  }
  const palavras = t.trim().split(/\s+/);
  if (!out.cat) {
    const exist = categorias.find(c => c && palavras.includes(sem(c)));
    if (exist) out.cat = exist;
  }
  if (!out.cat) {
    for (const [nome, lista] of CATS) {
      const ks = lista.split(' ');
      if (palavras.some(p => ks.includes(p)) || ks.some(k => k.length > 4 && t.includes(' ' + k))) {
        // usa o nome que a pessoa já usa, se existir com outro acento/caixa
        out.cat = categorias.find(c => sem(c) === sem(nome)) || nome; break;
      }
    }
  }
  if (out.tipo === 'receita' && out.cat === 'Contas') out.cat = '';
  if (out.parcelas && out.cat === 'Contas') out.cat = categorias.find(c => sem(c) === 'compras') || 'Compras';

  // ----- descrição: o que sobrou, sem verbos e preposições soltas -----
  tira(/\b(paguei|pagar|pago|paga|ja|quitei|quitado|gastei|gasto|comprei|compra de|recebi|recebido|receber|ganhei|lancar|lanca|lance|adicionar|adiciona|anota|anotar|registrar|registra|coloca|colocar|uma|um)\b/g);
  let d = t.replace(/\s+/g, ' ').trim();
  const solta = /^(de|do|da|dos|das|no|na|nos|nas|em|com|pra|para|pro|o|a|os|as|e|que|por|referente|ao|à)\s+|\s+(de|do|da|dos|das|no|na|em|com|pra|para|pro|o|a|e|que|por|ao)$/;
  for (let i = 0; i < 6; i++) d = d.replace(solta, '').trim();
  if (!d && out.cat) d = out.cat;
  // recupera acentos da frase original quando possível
  const origPalavras = original.split(/\s+/);
  d = d.split(' ').map(w => origPalavras.find(o => sem(o).replace(/[^a-z0-9]/g, '') === w)?.replace(/[.,]$/, '') || w).join(' ');
  out.desc = d ? d.charAt(0).toUpperCase() + d.slice(1) : '';

  out.faltando = ['desc', 'valor', 'venc'].filter(k => !out[k]);
  return out;
}
