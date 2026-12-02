# Controle Financeiro

App web instalável (PWA) para acompanhar receitas e despesas do mês, com status **em aberto**, **atrasado** e **pago**.

- Funciona offline e pode ser instalado na tela inicial do celular.
- Os dados ficam salvos no próprio aparelho (localStorage). Use **Exportar backup** de tempos em tempos.
- Para passar os dados para outro aparelho: exporte o backup num e importe no outro.

## Instalar no celular

- **Android (Chrome):** abra o site e toque em **Instalar app**, ou no menu ⋮ → *Instalar app*.
- **iPhone (Safari):** abra o site, toque em Compartilhar → *Adicionar à Tela de Início*.

## Publicar atualizações

Ao mudar arquivos, aumente a versão em `sw.js` (`financas-v1` → `financas-v2`) para os celulares pegarem a nova versão.

## Login e sincronização (Firebase)

Com o Firebase configurado, o app pede login e salva os lançamentos na nuvem, em `users/{uid}/lancamentos`.
Assim os mesmos dados aparecem no celular e no computador. Sem configuração, ele funciona só no aparelho.

1. Crie um projeto em https://console.firebase.google.com (o plano gratuito Spark basta).
2. **Authentication → Sign-in method:** ative **E-mail/senha** e, se quiser, **Google**.
3. **Authentication → Settings → Authorized domains:** adicione `hortaruga.github.io`.
4. **Firestore Database → Criar banco de dados** (modo produção). Na aba **Regras**, cole o conteúdo de `firestore.rules` e publique.
5. **Configurações do projeto → Seus apps → Web (`</>`)**: registre o app e copie o objeto `firebaseConfig`.
6. Cole esses valores em `firebase-config.js` e aumente a versão em `sw.js`.

Lançamentos que estavam só no aparelho antes do login podem ser enviados para a conta pelo aviso que aparece depois de entrar.
