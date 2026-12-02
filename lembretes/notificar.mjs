// Envia os lembretes de vencimento. Roda de hora em hora pelo GitHub Actions
// (.github/workflows/lembretes.yml) e só avisa cada pessoa no horário que ela escolheu.
//
// Variáveis:
//   FIREBASE_SERVICE_ACCOUNT  JSON da conta de serviço (segredo do repositório)
//   FORCAR=true               ignora o horário e o "já enviado hoje" (teste manual)
//   SIMULAR=true              não envia nada, só mostra o que seria enviado
//   APP_URL                   endereço do app, para abrir ao tocar na notificação
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldPath, FieldValue } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';

const FORCAR = process.env.FORCAR === 'true';
const SIMULAR = process.env.SIMULAR === 'true';
const APP_URL = process.env.APP_URL || 'https://hortaruga.github.io/financas/';
const FUSO = 'America/Sao_Paulo';

if (!process.env.FIREBASE_SERVICE_ACCOUNT && !process.env.FIRESTORE_EMULATOR_HOST) {
  console.log('Segredo FIREBASE_SERVICE_ACCOUNT não configurado. Nada a fazer.');
  process.exit(0);
}
const sa = process.env.FIREBASE_SERVICE_ACCOUNT ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT) : null;
initializeApp(sa ? { credential: cert(sa) } : { projectId: process.env.GCLOUD_PROJECT || 'demo-financas' });
const db = getFirestore();
const fcm = getMessaging();

// Data e hora de agora no fuso de Brasília.
const partes = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
  .formatToParts(new Date()).map(p => [p.type, p.value]));
const HOJE = `${partes.year}-${partes.month}-${partes.day}`;
const HORA = +partes.hour;
const diasAte = v => Math.round((Date.UTC(+v.slice(0, 4), +v.slice(5, 7) - 1, +v.slice(8, 10)) - Date.UTC(+HOJE.slice(0, 4), +HOJE.slice(5, 7) - 1, +HOJE.slice(8, 10))) / 864e5);
const brl = v => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
const quando = d => d === 0 ? 'hoje' : d === 1 ? 'amanhã' : d > 1 ? `em ${d} dias` : d === -1 ? 'venceu ontem' : `venceu há ${-d} dias`;

export function montarAviso(itens) {
  if (!itens.length) return null;
  itens.sort((a, b) => a.d - b.d);
  if (itens.length === 1) {
    const [i] = itens;
    const verbo = i.r.tipo === 'receita' ? (i.d < 0 ? 'atrasada' : 'a receber') : (i.d < 0 ? 'atrasada' : 'vence');
    const titulo = i.d < 0 ? `${i.r.desc} está ${verbo}` : i.r.tipo === 'receita' ? `${i.r.desc}: ${verbo} ${quando(i.d)}` : `${i.r.desc} ${verbo} ${quando(i.d)}`;
    return { title: titulo, body: `${brl(+i.r.valor || 0)}${i.d < 0 ? ', ' + quando(i.d) : ''}. Toque para abrir.` };
  }
  const atras = itens.filter(i => i.d < 0).length;
  const total = itens.filter(i => i.r.tipo === 'despesa').reduce((a, i) => a + (+i.r.valor || 0), 0);
  const titulo = atras === itens.length ? `${itens.length} contas atrasadas` : `${itens.length} contas para pagar${atras ? ` (${atras} atrasada${atras > 1 ? 's' : ''})` : ''}`;
  const linhas = itens.slice(0, 4).map(i => `${i.r.desc} ${quando(i.d)}: ${brl(+i.r.valor || 0)}`);
  if (itens.length > 4) linhas.push(`e mais ${itens.length - 4}`);
  return { title: titulo + (total ? `, ${brl(total)}` : ''), body: linhas.join('\n') };
}

async function main() {
  console.log(`Agora em Brasília: ${HOJE} ${HORA}h${FORCAR ? ' (forçado)' : ''}${SIMULAR ? ' (simulação)' : ''}`);
  const configs = await db.collection('lembretes').get();
  let enviados = 0;
  for (const doc of configs.docs) {
    const uid = doc.id, c = doc.data();
    const tokens = Object.keys(c.tokens || {});
    if (!tokens.length) continue;
    const hora = Number.isInteger(c.hora) ? c.hora : 9;
    if (!FORCAR && (hora !== HORA || c.ultimoEnvio === HOJE)) continue;
    const dias = Array.isArray(c.dias) && c.dias.length ? c.dias : [1, 0];
    const snap = await db.collection('users').doc(uid).collection('lancamentos').where('pago', '==', false).get();
    const itens = [];
    for (const d of snap.docs) {
      const r = d.data();
      if (!r.venc || (r.tipo === 'receita' && !c.receitas)) continue;
      const n = diasAte(r.venc);
      if (dias.includes(n) || (n < 0 && c.atrasadas !== false && n >= -60)) itens.push({ r, d: n });
    }
    const aviso = montarAviso(itens);
    if (!aviso) { console.log(`- ${uid.slice(0, 6)}…: nada para avisar`); if (!SIMULAR && !FORCAR) await doc.ref.update({ ultimoEnvio: HOJE }); continue; }
    console.log(`- ${uid.slice(0, 6)}…: "${aviso.title}" para ${tokens.length} aparelho(s)`);
    if (SIMULAR) { console.log('  ' + aviso.body.replace(/\n/g, '\n  ')); continue; }
    // Navegador (PWA) recebe só dados e o nosso sw.js mostra a notificação;
    // app da loja (Android/iOS) recebe uma notificação nativa.
    const tag = 'vencimentos-' + HOJE;
    const msgs = tokens.map(token => {
      const plat = (c.tokens[token] && c.tokens[token].plataforma) || 'web';
      if (plat === 'android') return { token, notification: aviso, data: { url: APP_URL },
        android: { priority: 'high', notification: { channelId: 'vencimentos', icon: 'ic_stat_notify', color: '#0a2540', tag } } };
      if (plat === 'ios') return { token, notification: aviso, apns: { payload: { aps: { sound: 'default', 'thread-id': 'vencimentos' } } } };
      return { token, data: { title: aviso.title, body: aviso.body, url: APP_URL, tag }, webpush: { headers: { Urgency: 'high', TTL: String(12 * 3600) } } };
    });
    const res = await fcm.sendEach(msgs);
    const mortos = [];
    res.responses.forEach((r, i) => {
      if (r.success) enviados++;
      else {
        console.log(`  falhou (${r.error?.code})`);
        if (['messaging/registration-token-not-registered', 'messaging/invalid-registration-token', 'messaging/invalid-argument'].includes(r.error?.code)) mortos.push(tokens[i]);
      }
    });
    const pares = [];
    if (!FORCAR) pares.push(new FieldPath('ultimoEnvio'), HOJE);
    for (const t of mortos) pares.push(new FieldPath('tokens', t), FieldValue.delete());
    if (pares.length) await doc.ref.update(...pares);
  }
  console.log(`Notificações enviadas: ${enviados}`);
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e); process.exit(1); });
