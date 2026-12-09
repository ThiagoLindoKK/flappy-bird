# Flappy Natal — multiplayer e vila de Natal

Atualização do projeto existente para Vercel + Neon. Não é necessário criar outro projeto, outro banco ou outro GAME_SECRET. Todo o desenho é feito por código em Canvas, sem imagens externas.

## Atualizar seu site: nesta ordem

1. Extraia o ZIP no computador. Abra a pasta `flappy-natal-multiplayer`.
2. No Neon, abra seu projeto `flappy-natal`, branch `production`, banco `neondb`, e entre em **Postgres database → SQL Editor**.
3. Abra o arquivo `migration-multiplayer.sql` deste pacote, copie todo o conteúdo para o editor e clique em **Run**. Ele preserva o ranking existente, permite zero pontos e cria as tabelas de salas, moedas e compras. Pode ser executado novamente sem apagar os dados. No seu banco já instalado, não é necessário executar `schema.sql` de novo.
4. No mesmo repositório GitHub conectado ao seu site, entre em **Add file → Upload files**. Arraste o CONTEÚDO da pasta extraída (pastas `api`, `public`, `server`, `scripts`, `tests` e os arquivos da raiz). Não arraste a pasta externa inteira: `package.json` e `vercel.json` devem continuar na raiz do repositório. Confirme em **Commit changes**. As pastas podem ser arrastadas diretamente do Explorador do Windows para a página de upload.
5. Mantenha `DATABASE_URL` e `GAME_SECRET` atuais nas variáveis de ambiente da Vercel, em Production. Não publique os valores no GitHub nem no HTML. Este pacote contém apenas um exemplo sem credenciais.
6. Aguarde o novo deployment na Vercel ficar **Ready**. Se não começar automaticamente, abra **Deployments → menu de três pontos → Redeploy** no projeto existente.
7. Abra seu domínio e recarregue com Ctrl+F5. No celular, recarregue a página. O antigo `public/game.js`, caso ainda exista no repositório, deixou de ser usado e pode ser excluído.

Para uma instalação em banco completamente vazio: execute primeiro `schema.sql`, depois `migration-multiplayer.sql`.

## Conferir a atualização

- O apelido aparece no canto superior esquerdo da área do jogo.
- A tela inicial tem **Jogar sozinho** e **Multiplayer** lado a lado.
- O Top 5 aparece como tabela e tem botões verdes **Desafiar**, com animação de respiração. Ele desaparece durante o voo.
- Não existe modo treino. Toda partida concluída, mesmo com zero pontos, é enviada. A tabela mostra até cinco melhores resultados, considerando cada combinação de navegador e apelido. Apelidos diferentes no mesmo aparelho podem ocupar posições distintas.
- Na vila, a camisa abre o guarda-roupa e a engrenagem abre os ajustes de volume, brilho, cores e texto. Loja e Corridas ficam na base da tela. O X no guarda-roupa retira o gorro e os acessórios. O trenó com duas renas custa 30 moedas.

## Testar uma corrida com duas pessoas

1. Use dois dispositivos ou dois perfis de navegador diferentes. Duas abas no mesmo perfil representam o MESMO jogador. Uma janela anônima pode servir como segundo jogador de teste.
2. Cada pessoa preenche seu apelido e abre **Multiplayer → Corridas**.
3. A primeira cria a sala e compartilha o código de seis caracteres. A segunda escolhe entrar e informa o código.
4. Cada pessoa clica em **Pronto**. Aparecem um check em pixel art e o botão vermelho **Cancelar**. O dono só pode iniciar quando todos estiverem prontos; são necessários de 2 a 10 jogadores.
5. Após a contagem regressiva, todos voam pela mesma rota. Os demais jogadores aparecem como fantasmas; as miniaturas no topo ficam cinza quando morrem.
6. Quem morrer acompanha os sobreviventes. A corrida só apresenta o resultado quando o último jogador também morre. O vencedor recebe **10 moedas**, uma única vez.
7. Duas vitórias rendem as **20 moedas** dos chifres de rena. Compre na loja e equipe em Personalização.

## Habilidades e controles

Clique, toque ou Espaço: pular. P: pausar somente uma partida solo. D ou botão na tela: dash quando equipado.

As três habilidades custam 10 moedas cada, são desbloqueios permanentes e apenas uma pode ser equipada por corrida multiplayer. Esse preço foi definido nesta versão, pois o pedido especificava apenas o preço dos chifres. As moedas são virtuais, obtidas por vitórias, sem compra com dinheiro real.

- **Segunda estrela:** coração com + verde. Uma vida extra automática e 1,2 segundo de proteção ao retornar.
- **Asas de anjo:** asas em pixel art. Reduz a aceleração de queda e a velocidade máxima de descida.
- **Passo relâmpago:** bota com traços de velocidade. Avanço de 0,6 segundo que atravessa paredes de doce somente durante o efeito; recarga de 8 segundos. Chão e teto continuam perigosos.

As frases especiais aparecem após 1,5 segundo sobre o cartão com o mouse ou com foco pelo teclado. Os efeitos também têm uma descrição direta visível, inclusive no celular. Chifres são um acessório visual permanente, sem vantagem física. Novas skins ficam para uma próxima atualização.

Jogar sozinho e Tentar novamente sorteiam uma rota própria. Para repetir a rota de alguém, clique em Desafiar na tabela. Ao desafiar um recorde multiplayer, o jogador recebe temporariamente a mesma habilidade daquele replay, garantindo condições equivalentes. Os fantasmas antigos continuam compatíveis.

## Conexão, identidade e regras

- Salas sincronizam com funções da Vercel e Neon por consultas periódicas: a cada 1 segundo no lobby e aproximadamente 0,5 segundo na corrida. Movimentos próprios são imediatos; os demais são interpolados e podem apresentar atraso de rede. Não utiliza WebSocket nem exige outra conta de serviço.
- O servidor reproduz a física a partir dos comandos recebidos, verifica pontuações e impede compras sem saldo e créditos duplicados. Isso não representa proteção absoluta contra automação.
- Mais de 8 segundos sem sincronização durante a corrida elimina o participante por desconexão. Uma partida interrompida por desconexão não gera um replay completo para o ranking e não pode vencer. No lobby, ausentes são removidos após 30 segundos e o dono é transferido.
- Empate no mesmo passo de simulação não concede moedas. Existe limite técnico de 10 minutos por corrida.
- Tentativas solo concluídas cujo envio falha ficam numa fila local para reenviar com o botão de repetição, sujeitas à validade do token do servidor. Não apague os dados do navegador antes do reenvio.
- Identidade, compras e moedas são associadas ao cookie assinado deste navegador. Não há conta com login ou recuperação entre dispositivos. Apagar cookies, usar outro navegador ou trocar GAME_SECRET pode fazer você aparecer como outro jogador. O apelido sozinho não recupera o perfil.
- As salas expiram após duas horas. Os registros expirados podem ser removidos periodicamente com `DELETE FROM natal_rooms WHERE expires_at < now();`. A sincronização gera consultas: acompanhe os limites de uso da Neon e Vercel conforme aumentar o público.

## Desenvolvimento e testes

Node.js 22 ou superior. Execute `npm ci` e `npm test`. Para rodar localmente, copie `.env.example` para `.env.local`, preencha suas credenciais apenas nesse arquivo e execute `npm run dev`. Antes de iniciar pela primeira vez, execute `node scripts/migrate-outfits.mjs` para adicionar os campos de vestuário. Na Vercel essa etapa ocorre automaticamente durante o build. Abra http://localhost:8080.

Foram aprovados 15 testes automatizados: replays antigos e novos, autenticação, ranking, pontuação zero, API solo, menus, compras atômicas, entrada concorrente nas salas, limite de 10, prontidão, vencedor, moedas, habilidades e migração repetível. Os testes de banco usam PostgreSQL embarcado via PGlite; os testes de interface usam DOM simulado. Ainda é necessário conferir a aparência e a sincronização em navegadores reais, em pelo menos dois dispositivos, depois da publicação. Esta entrega não altera automaticamente o site publicado.
