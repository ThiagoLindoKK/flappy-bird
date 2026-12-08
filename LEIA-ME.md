# Flappy Natal — ranking global e fantasmas

Esta versão preserva o visual natalino diurno em pixel art e adiciona Top 5 global, apelidos e desafios contra replays. O pacote está preparado para a Vercel, mas ainda precisa que você crie e conecte o banco Neon. Nenhuma conta ou banco foi criado automaticamente.

## Publicar: passo a passo

1. Extraia o ZIP. Use a pasta `flappy-natal-vercel` como raiz do projeto. Envie o conteúdo dela para um repositório no GitHub (incluindo `api`, `public`, `server`, `package.json`, `package-lock.json` e `vercel.json`). Não envie somente o HTML e não envie o ZIP inteiro como arquivo do site.
2. No [Neon](https://neon.com), crie seu projeto PostgreSQL. Abra o **SQL Editor**, cole todo o conteúdo de `schema.sql` e execute uma vez. Isso cria as tabelas.
3. No painel do Neon, abra **Connect** e copie a connection string PostgreSQL. Ela começa com `postgresql://`. Guarde-a apenas nas configurações do servidor; não coloque no HTML nem no GitHub.
4. Na [Vercel](https://vercel.com), importe o repositório. Se a pasta estiver dentro de outro repositório, selecione `flappy-natal-vercel` em **Root Directory**. Use **Framework Preset: Other**, **Output Directory: public** e deixe o **Build Command** vazio. A instalação usa o `package.json` e o lockfile.
5. Antes do deploy, configure estas duas variáveis em **Environment Variables** para **Production** (e **Preview**, se quiser testar previews):

| Nome | Valor |
| --- | --- |
| `DATABASE_URL` | Connection string copiada do Neon, com os parâmetros de SSL fornecidos por ele |
| `GAME_SECRET` | Segredo aleatório de pelo menos 32 caracteres, exclusivo deste projeto |

Para gerar `GAME_SECRET` no terminal com Node.js instalado:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

6. Clique em **Deploy**. Se configurar variáveis depois de publicar, faça um **Redeploy** para aplicá-las. Se usar a integração Neon pelo marketplace, confira se a variável foi criada com o nome exato `DATABASE_URL`.
7. Abra a URL de produção em uma janela anônima. O jogo deve abrir sem login da Vercel. Se houver proteção de acesso no projeto, configure o acesso de produção como público para cumprir o objetivo de qualquer pessoa jogar. Não compartilhe links de preview protegidos como se fossem o site público.
8. Digite um apelido, jogue e marque ao menos 1 ponto. Ao perder, aguarde **“Voo salvo”**. Abra a mesma URL no celular, atualize o ranking e clique em **Desafiar** ao lado do nome. Após a contagem de 3 segundos, o fantasma aparece junto ao seu pássaro.

## O que foi incluído

- Top 5 compartilhado pelo banco: uma entrada com o melhor voo por identidade de navegador.
- Critério: maior pontuação; no empate, quem registrou primeiro. Um identificador desempata registros com timestamp idêntico.
- Botão **Desafiar** em cada linha: usa a mesma seed, os mesmos obstáculos, a mesma velocidade e os pulos gravados da partida selecionada.
- Fantasma azul semitransparente, sem colisão com o jogador. Após perder, **Assistir ao fantasma até o fim** permite acompanhar o restante da rota.
- Controle por clique, toque e espaço; P para pausar. Ao ocultar a aba, ambos os pássaros pausam.
- Layout de duas colunas no PC; no celular, ranking abaixo do jogo.
- Contagem regressiva, estados de carregamento, ranking vazio e mensagens de indisponibilidade.
- Reenvio de pontuação em falha de conexão, sem duplicar o registro. A gravação pendente permanece na memória enquanto a página ficar aberta; recarregar a página a descarta. O token de envio dura 1 hora.
- Treino sem ranking quando o backend não estiver configurado ou estiver indisponível.
- Sons sintetizados e toda a arte desenhada em Canvas, sem imagens externas.

## Como o replay funciona

A física roda a 120 passos por segundo, independentemente da taxa de atualização da tela. `public/engine.js` é usado pelo jogo, pelo fantasma e pelo backend. O servidor escolhe a seed e assina uma autorização de partida. O navegador grava os números dos passos em que houve um pulo. Ao receber o resultado, o servidor simula o voo até sua colisão (ou limite de 10 minutos) e calcula a pontuação. Ele não aceita um número de pontos informado pelo navegador.

O banco guarda as gravações das partidas pontuadas. Um fantasma já selecionado continua disponível mesmo que seu dono saia do Top 5 ou bata o próprio recorde. Após ultrapassar o fim do replay, o jogador continua normalmente na sequência de obstáculos dessa seed.

## Identidade, dados e limites

- Não há cadastro ou senha. Um cookie assinado e HttpOnly identifica o navegador. O apelido é público e não é uma identidade verificada. Apelidos iguais podem pertencer a pessoas diferentes.
- Limpar cookies, trocar de navegador ou jogar em outro dispositivo cria outra identidade. Acesso é compartilhado; a identidade pessoal não é sincronizada entre dispositivos nesta versão.
- Os recordes locais da versão HTML anterior não são enviados ao ranking: eles não têm gravação validável. O recorde local continua separado do Top 5.
- Apelido, pontuação e replay são públicos. O banco não guarda IP bruto; para limitar envios, guarda um hash com segredo do servidor. A hospedagem pode manter seus próprios logs de acesso.
- Existe limitação de início/envio e verificação de assinatura, duração e física. Isso barra adulterações simples, mas não promete impedir bots ou cópias de trajetórias públicas. Para competições com prêmios, seria necessário um sistema adicional de contas e controle de abuso.
- Cada partida tem no máximo 10 minutos. Ao atingir esse limite, ela é concluída com a pontuação obtida.
- Trocar `GAME_SECRET` invalida sessões e cookies existentes. Mudar a física exige mudar `VERSION` em `engine.js` e o filtro de versão do ranking em `server/db.js` para evitar misturar replays incompatíveis.
- Os registros acumulam no banco. Para um site de muito tráfego, acompanhe o consumo e defina retenção/arquivamento. Não remova replays sem considerar desafios já selecionados.

## Executar no computador

Requer Node.js 22 ou superior. Na pasta do projeto:

```sh
npm ci
npm run dev
```

Abra `http://localhost:8080`. Sem configurações, o treino funciona e o ranking informa que está indisponível. Para usar o banco real localmente, copie `.env.example` para `.env.local` e preencha `DATABASE_URL` e `GAME_SECRET`. O SQL precisa estar executado no Neon. Não abra `index.html` por duplo clique: esta versão usa módulos e rotas de API.

Para executar os testes:

```sh
npm test
```

Os 9 testes automatizados cobrem física/reprodução, rota idêntica, rejeição de gravações inválidas, assinatura, identidade, apelidos, fluxo do cliente com DOM simulado, ranking e API com PostgreSQL local em memória (PGlite). Incluem empate, apenas um melhor voo por identidade, reenvio idempotente, treino e espectador.

A conexão com uma conta Neon real e o deploy na Vercel ainda precisam ser conferidos depois da configuração. A inspeção visual em navegador nesta sessão não foi concluída porque a prévia local não estava acessível ao navegador de teste.

## Arquivos

| Caminho | Função |
| --- | --- |
| `public/index.html` | Interface, estilos, ranking e controles |
| `public/game.js` | Canvas, entrada, áudio, menu e cliente do ranking |
| `public/engine.js` | Física determinística e validação do replay |
| `api/game.js` | API da Vercel: Top 5, iniciar partida e enviar replay |
| `server/db.js` | Consultas parametrizadas e limite de requisições |
| `server/security.js` | Cookie, assinatura e validação dos apelidos |
| `schema.sql` | Estrutura do banco |
| `vercel.json` | Configuração de publicação |
| `tests/` | Testes automatizados |

## Solução de problemas

- **“Configure GAME_SECRET”**: adicione o segredo nas variáveis do projeto e faça redeploy.
- **“Ranking ainda não foi configurado”**: adicione `DATABASE_URL` e faça redeploy.
- **“Ranking indisponível”**: confira a connection string e se executou `schema.sql` no mesmo banco. Consulte os logs da função na Vercel.
- **404 em `/api/game`**: você publicou só a pasta `public`. A raiz deve conter também `api`, `server` e `package.json`; apenas a saída estática é `public`.
- **Não entrei no Top 5**: o voo é salvo mesmo fora do Top 5; apenas os cinco maiores recordes de jogadores distintos aparecem.
- **“Partida expirada”**: inicie outra partida; o token é válido por 1 hora incluindo pausas.

Referências oficiais consultadas: [Vercel Node.js Functions](https://vercel.com/docs/functions/runtimes/node-js), [variáveis de ambiente](https://vercel.com/docs/environment-variables), [driver Neon](https://github.com/neondatabase/serverless).
