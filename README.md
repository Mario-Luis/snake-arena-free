# Snake Arena — versão gratuita (sem Cloud Functions)

## O que está incluído
- Jogo Snake para computador e celular.
- Login somente com Google.
- Perfil automático do jogador.
- Ranking global com os três melhores jogadores.
- Pontuação salva diretamente no Firestore, sem Cloud Functions e sem exigir o plano Blaze.

**Importante sobre o ranking:** como não há servidor validando a partida, um usuário tecnicamente habilidoso pode falsificar pontuações. As regras impedem que um jogador altere o documento de outro jogador e impedem diminuir o próprio recorde, mas não tornam a pontuação inviolável.

## 1. Configurar o Firebase
1. Acesse https://console.firebase.google.com/ e abra seu projeto `snake-arena-ec0b2`.
2. Em Authentication > Sign-in method, ative Google.
3. Em Authentication > Settings > Authorized domains, confirme que `localhost` está autorizado para testes.
4. Em Firestore Database, crie o banco (se ainda não criou).
5. Na pasta do projeto, crie `firebase-config.js` ao lado de `app.js`, `index.html` e `styles.css`. Copie os valores do aplicativo Web do Firebase neste formato:

```js
export const firebaseConfig = {
  apiKey: "SUA_API_KEY",
  authDomain: "SEU_PROJETO.firebaseapp.com",
  projectId: "SEU_PROJECT_ID",
  storageBucket: "SEU_BUCKET",
  messagingSenderId: "SEU_SENDER_ID",
  appId: "SEU_APP_ID"
};
```

Não coloque esse arquivo dentro de uma subpasta. Ele deve ficar no mesmo nível de `app.js`.

## 2. Publicar as regras do Firestore sem Blaze
Instale o Firebase CLI (se ainda não tiver), entre na conta e selecione o projeto:

```bash
npm install -g firebase-tools
firebase login
firebase use --add
```

Escolha `snake-arena-ec0b2` quando o terminal perguntar. Depois, na pasta principal do projeto, publique somente as regras:

```bash
firebase deploy --only firestore:rules
```

Esta versão não usa Cloud Functions, não precisa do diretório `functions` e não precisa executar `firebase deploy --only functions`.

## 3. Testar localmente
Na pasta principal do projeto, execute:

```bash
npx serve .
```

Abra o endereço local mostrado no terminal. Não abra o `index.html` diretamente pelo Finder.

## 4. Publicar o site (opcional)
O Firebase Hosting tem uma cota gratuita no plano Spark. Para publicar:

```bash
firebase deploy --only hosting
```

Confira os limites atuais do plano Spark no console do Firebase. Não ative o Blaze se sua intenção é não cadastrar faturamento.
