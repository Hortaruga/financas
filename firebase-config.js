// Configuração do Firebase (login e sincronização entre aparelhos).
// Enquanto estiver null, o app funciona sem login e salva os dados só no aparelho.
// Esses valores NÃO são senha: o Firebase foi feito para eles ficarem no site.
// Quem protege os dados são as regras em firestore.rules.
export const firebaseConfig = null;
/* Exemplo, depois de configurado:
export const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "seu-projeto.firebaseapp.com",
  projectId: "seu-projeto",
  storageBucket: "seu-projeto.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123"
};
*/
