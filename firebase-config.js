// Configuração do Firebase (login e sincronização entre aparelhos).
// Esses valores NÃO são senha: o Firebase foi feito para eles ficarem no site.
// Quem protege os dados são as regras em firestore.rules (publicadas no console do Firebase).
// Para voltar a usar sem login (dados só no aparelho), troque por: export const firebaseConfig = null;
export const firebaseConfig = {
  apiKey: "AIzaSyB7hbSZLysyeBwW9j9EFydf3QqM57eDQw8",
  authDomain: "app-financas-88d26.firebaseapp.com",
  projectId: "app-financas-88d26",
  storageBucket: "app-financas-88d26.firebasestorage.app",
  messagingSenderId: "303394919992",
  appId: "1:303394919992:web:3ef7f9e348522eb0e938cd",
  // Chave pública para notificações (Configurações do projeto > Cloud Messaging > Certificados push da Web).
  vapidKey: "BB090zXyW4EUmixBRqEtM4NdpUzwsV7dsqOEQob1ge0zl4B3goBC39-3dbW4AAnwu_5J1k52mmCDCjnhdOztoII"
};
