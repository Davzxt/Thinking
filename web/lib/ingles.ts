// Dicionário português → inglês. Uma frase por linha: português|inglês.
const TEXTO = `
Laboratório|Lab
LLM|LLM
Desafio|Challenge
Avançado|Advanced
Arquiteturas|Architectures
Arquiteturas da comunidade|Community architectures
Placar de arquiteturas|Architecture leaderboard
Criar conta|Sign up
Já tenho conta|I have an account
Entrar ou criar conta|Sign in or sign up
Sua conta na Thinking.|Your Thinking account.
Com uma conta você publica, entra no placar e recebe curtidas. Para treinar, não precisa.|With an account you can publish, join the leaderboard and get likes. You don't need one to train.
Ainda não tem conta? Criar uma com este e-mail|No account yet? Create one with this email
Já foram criadas 3 contas desta internet hoje. Use "Já tenho conta" ou tente amanhã.|3 accounts were already created from this connection today. Use "I have an account" or try tomorrow.
Pular para o conteúdo|Skip to content
Thinking: invente a arquitetura de IA que vai superar as de hoje|Thinking: invent the AI architecture that beats today's
Monte arquiteturas de IA do zero, treine no seu PC com datasets liberados para uso comercial e compare seu resultado no placar da comunidade.|Build AI architectures from scratch, train on your own PC with datasets cleared for commercial use and compare your result on the community leaderboard.
Cérebros|Brains
Cérebro|Brain
Mundo|World
Vida por regras|Life by rules
Explorar|Explore
Placar|Leaderboard
Datasets|Datasets
Preços|Pricing
Docs|Docs
Entrar|Sign in
Abrir o app|Open the app
Criar minha IA|Create my AI
Laboratório aberto de arquiteturas de IA.|An open lab for AI architectures.
Laboratório aberto de arquiteturas de IA|An open lab for AI architectures
Produto|Product
Recursos|Resources
Documentação|Documentation
Treino no seu PC|Training on your PC
Status|Status
Legal|Legal
Termos de uso|Terms of use
Privacidade|Privacy
Política de privacidade|Privacy policy
Licenças dos datasets|Dataset licenses
Principal|Main
Thinking, página inicial|Thinking, home page
por|by
de|of
e|and
em|in
ou|or
a|the
Abra, brinque e faça a sua versão.|Open it, play with it and make your own version.
Abrir no laboratório|Open in the lab
A Thinking só deixa treinar com dados de uso comercial. Cada dataset tem a licença, a fonte e a atribuição registradas, e a data em que a equipe conferiu. Os que estão em revisão aparecem aqui, mas só liberam para treino depois da conferência.|Thinking only allows training on data cleared for commercial use. Every dataset has its license, source and attribution on record, plus the date the team checked it. Those under review show up here, but can only be used for training after the check.
Liberado|Cleared
Em revisão|Under review
Licença|License
Fonte|Source
Tamanho|Size
Atribuição|Attribution
Conferido|Checked
Licenças aceitas|Accepted licenses
Datasets próprios passam por quarentena e checagem antes de ficarem disponíveis.|Your own datasets go through quarantine and checks before they become available.
API e workers|API and workers
Como os servidores e o app de treino conversam com o site.|How the servers and the training app talk to the site.
Os workers (VPS que conferem treinos e geram respostas) só fazem conexões de saída. Nenhuma porta precisa ficar aberta.|Workers (the VPS machines that check trainings and generate answers) only make outgoing connections. No port needs to be open.
Se um worker para de mandar sinal por 3 minutos, o trabalho volta para a fila e outro worker assume.|If a worker goes silent for 3 minutes, the job returns to the queue and another worker takes over.
App de treino local|Local training app
Toda requisição do app é assinada com a chave Ed25519 do aparelho:|Every request from the app is signed with the device's Ed25519 key:
Como a Thinking funciona|How Thinking works
Tudo o que você precisa para montar, treinar e comparar uma arquitetura.|Everything you need to build, train and compare an architecture.
Atalhos:|Shortcuts:
Treinar no seu PC|Train on your PC
1. Uma arquitetura é uma receita|1. An architecture is a recipe
Você não envia código: envia uma|You don't upload code: you upload a
configuração|configuration
com blocos e números. Isso deixa a plataforma segura (ninguém roda código estranho nos nossos servidores) e torna toda arquitetura comparável. Os blocos disponíveis:|made of blocks and numbers. That keeps the platform safe (nobody runs strange code on our servers) and makes every architecture comparable. The available blocks:
Atenção|Attention
Memória recorrente (GRU)|Recurrent memory (GRU)
Convolução causal|Causal convolution
Mistura de especialistas|Mixture of experts
N-gramas por hash|Hashed n-grams
N-gramas|N-grams
Bloco repetido|Repeated block
2. Cada modalidade vira tokens|2. Every modality becomes tokens
. Placar em|. Leaderboard in
3. Como o placar é justo|3. How the leaderboard stays fair
O conjunto de teste fica só nos servidores da Thinking. Ninguém baixa, nem no treino local. Toda avaliação é feita pelos nossos workers, com o mesmo código e os mesmos dados. A métrica é a média de bits que o modelo precisa para prever cada unidade (caractere, pixel, amostra). Para texto com BPE, os bits dos tokens são divididos pelo número de caracteres.|The test set lives only on Thinking's servers. Nobody can download it, not even for local training. Every evaluation is done by our workers, with the same code and the same data. The metric is the average number of bits the model needs to predict each unit (character, pixel, sample). For BPE text, token bits are divided by the number of characters.
4. Onde o treino roda|4. Where training runs
Seu PC|Your PC
como funciona|how it works
Servidores da Thinking|Thinking's servers
5. Regras|5. Rules
Só datasets com licença de uso comercial. Licenças NC, ND e “só pesquisa” são recusadas.|Only datasets licensed for commercial use. NC, ND and “research only” licenses are refused.
Proibido treinar para imitar pessoas reais sem consentimento, gerar conteúdo sexual, ou qualquer uso ilegal.|Training to imitate real people without consent, to generate sexual content, or for any illegal use is forbidden.
Tentativas de burlar a cota ou o placar levam à exclusão da conta.|Attempts to cheat the quota or the leaderboard lead to account removal.
Treinar no seu PC: 1 hora por dia|Train on your PC: 1 hour a day
Use a sua placa de vídeo, de graça. O tempo é contado pelo servidor da Thinking, não pelo seu computador.|Use your own graphics card, for free. Time is counted by Thinking's server, not by your computer.
Como usar|How to use it
Instale o app de treino (Windows, Mac ou Linux) baixando|Install the training app (Windows, Mac or Linux) by downloading
(precisa de Python 3.10 ou mais novo).|(needs Python 3.10 or newer).
No site, gere um|On the site, generate a
código de pareamento|pairing code
e digite no app. Cada conta pode ter até 2 aparelhos.|and type it in the app. Each account can have up to 2 devices.
Escolha a arquitetura e o dataset. O app pede um ticket ao servidor e começa a treinar.|Choose the architecture and the dataset. The app asks the server for a ticket and starts training.
A cada 5 minutos o app renova o ticket. Sem internet, ele pausa.|Every 5 minutes the app renews its ticket. Without internet, it pauses.
No fim, o app envia o modelo. A Thinking confere o treino e avalia no teste escondido. Se estiver tudo certo, o resultado entra no placar.|At the end, the app uploads the model. Thinking checks the training and evaluates it on the hidden test. If everything is right, the result enters the leaderboard.
Por que o tempo não pode ser burlado|Why the clock can't be cheated
O relógio é o do servidor.|The clock is the server's.
Mudar a hora do computador não muda nada.|Changing your computer's time changes nothing.
Tickets assinados de 5 minutos.|Signed 5-minute tickets.
Cada ticket é assinado com uma chave que só o servidor tem. Sem ticket válido, o app não recebe as chaves dos próximos blocos de dados.|Each ticket is signed with a key only the server has. Without a valid ticket, the app doesn't get the keys to the next data blocks.
Dados cifrados.|Encrypted data.
Os blocos do dataset chegam cifrados (AES-256-GCM) e cada ticket libera só os próximos.|Dataset blocks arrive encrypted (AES-256-GCM) and each ticket unlocks only the next ones.
Registro encadeado.|Chained log.
O app registra o progresso do treino numa corrente de hashes ligada a cada ticket. Mexer em um elo quebra todos os seguintes.|The app logs training progress in a chain of hashes tied to each ticket. Touching one link breaks all the ones after it.
Prova de treino.|Proof of training.
Quando o modelo volta, nossos servidores refazem trechos sorteados do treino e comparam. Treinos muito grandes são conferidos em parte. Treino feito fora dos tickets, rápido demais para o hardware, ou inventado, é recusado.|When the model comes back, our servers redo randomly chosen parts of the training and compare. Very large trainings are partly checked. Training done outside the tickets, too fast for the hardware, or made up is refused.
O que dá e o que não dá para garantir|What can and can't be guaranteed
Nenhum programa que roda no computador de alguém é 100% à prova de hacker: o dono da máquina controla a memória dela. O que a Thinking garante é que|No program running on someone's computer is 100% hacker-proof: the owner of the machine controls its memory. What Thinking guarantees is that
treino fora da cota não vale nada na plataforma|training outside the quota is worth nothing on the platform
Entre para começar a construir.|Sign in to start building.
Entre com seu e-mail e senha, ou crie uma conta em poucos segundos.|Sign in with your email and password, or create an account in seconds.
Ao entrar, você concorda com os|By signing in, you agree to the
Não deu para entrar com o GitHub agora. Tente com e-mail e senha.|Couldn't sign in with GitHub right now. Try email and password.
Seu GitHub não tem um e-mail verificado. Entre com e-mail e senha.|Your GitHub has no verified email. Sign in with email and password.
Mãos empilhando camadas de uma rede neural|Hands stacking layers of a neural network
Explorar arquiteturas|Explore architectures
Tudo o que a comunidade publicou. Abra, entenda como funciona e faça um fork para melhorar.|Everything the community has published. Open one, see how it works and fork it to make it better.
Buscar|Search
Todas|All
Recentes|Recent
Melhor resultado|Best result
Mais estrelas|Most stars
Nada por aqui ainda.|Nothing here yet.
Seja o primeiro a publicar|Be the first to publish
Buscar por nome ou descrição|Search by name or description
Modalidade|Modality
Ordem|Order
Licenças e atribuições|Licenses and attributions
Atribuições exigidas pelos datasets liberados na Thinking. Modelos treinados com dados CC BY-SA devem manter esta atribuição.|Attributions required by the datasets cleared on Thinking. Models trained on CC BY-SA data must keep this attribution.
fonte|source
Privada|Private
fork de|fork of
· versão|· version
· atualizada|· updated
Treinar|Train
Testar no playground|Try in the playground
no teste|on the test
parâmetros|parameters
memória para rodar|memory to run
Como ela é por dentro|What's inside
Entrada:|Input:
. Contexto de|. Context of
tokens, dimensão|tokens, dimension
Onde vão os parâmetros|Where the parameters go
Resultados|Results
Ainda não tem treino concluído.|No finished training yet.
Onde|Where
Passos|Steps
Quando|When
PC (conferido)|PC (checked)
Configuração completa (JSON)|Full configuration (JSON)
Forks da comunidade|Community forks
Conversa|Discussion
Arquitetura|Architecture
Invente a arquitetura que vai superar as IAs de hoje.|Invent the architecture that beats today's AIs.
Parta de um modelo leve, monte cada camada do zero, treine no seu PC com datasets liberados para uso comercial e compare seu resultado com o de pessoas do mundo todo.|Start from a light model, build each layer from scratch, train on your own PC with datasets cleared for commercial use and compare your result with people from all over the world.
Começar a construir|Start building
Ver o placar|See the leaderboard
arquiteturas públicas|public architectures
treinos concluídos|finished trainings
datasets verificados|verified datasets
Nunca mexeu com IA? Monte um cérebro.|Never touched AI? Build a brain.
Puxe neurônios, ligue do seu jeito e veja uma criatura aprender em segundos, no próprio navegador. Todo dia tem um desafio igual para o mundo inteiro.|Drag neurons in, wire them your way and watch a creature learn in seconds, right in your browser. Every day brings one challenge, the same for the whole world.
Abrir os Cérebros|Open Brains
Do primeiro neurônio ao topo do placar, em quatro passos.|From the first neuron to the top of the leaderboard, in four steps.
Monte|Build
Arraste camadas, atenção, memória e n-gramas num mapa visual. Ou edite a configuração direto.|Drag layers, attention, memory and n-grams on a visual map. Or edit the configuration directly.
Treine|Train
Escolha a área e o dataset. O app treina no seu PC, 1 hora por dia, e a gente confere o resultado.|Pick the field and the dataset. The app trains on your PC, 1 hour a day, and we check the result.
Compare|Compare
Todo modelo é medido no mesmo teste escondido. Menos bits por caractere, mais alto no placar.|Every model is measured on the same hidden test. Fewer bits per character, higher on the leaderboard.
Compartilhe|Share
Publique, receba forks, entre em desafios e evolua junto com a comunidade.|Publish, get forked, join challenges and improve with the community.
Veja por dentro. Mude o que quiser.|See inside. Change anything.
Cada bloco mostra o que está acontecendo e o que vai acontecer: formato dos tensores, parâmetros, memória e quanto tempo de treino o treino vai usar.|Every block shows what is happening and what will happen: tensor shapes, parameters, memory and how much training time it will take.
Editor visual e editor de configuração lado a lado|Visual editor and configuration editor side by side
Estimativa de parâmetros, RAM e tempo antes de treinar|Estimates of parameters, RAM and time before you train
Histórico de versões e forks de cada arquitetura|Version history and forks for every architecture
Entrada|Input
Embedding|Embedding
Atenção ×4|Attention ×4
Saída|Output
params 8,7 M · memória 604 MB · 1,576 BPC|params 8.7 M · memory 604 MB · 1.576 BPC
O mesmo núcleo aprende texto, imagem, som e muito mais.|The same core learns text, images, sound and much more.
Toda modalidade vira uma sequência de tokens. Quem melhora o núcleo melhora todas as áreas de uma vez, e cada área tem o seu placar.|Every modality becomes a sequence of tokens. Improve the core and you improve every field at once, and each field has its own leaderboard.
Texto|Text
Gerar, completar, conversar com RAG. Placar em BPC.|Generate, complete, chat with RAG. Leaderboard in BPC.
Código|Code
Completar código byte a byte.|Complete code byte by byte.
Imagem|Image
Gerar e classificar imagens pixel a pixel.|Generate and classify images pixel by pixel.
Áudio|Audio
Fala e sons em μ-law a 8 kHz.|Speech and sounds in μ-law at 8 kHz.
Vídeo|Video
Clipes curtos em baixa resolução.|Short low-resolution clips.
Séries temporais|Time series
Previsão de valores ao longo do tempo.|Forecasting values over time.
Só datasets de uso comercial|Only datasets for commercial use
Cada dataset tem a licença conferida e registrada. O que você treinar aqui, você pode usar.|Every dataset has its license checked and recorded. What you train here, you can use.
1 hora por dia|1 hour a day
Treine no seu próprio PC. Sem configurar servidor e sem cartão para começar.|Train on your own PC. No server to set up and no card needed to start.
1 hora por dia no seu PC|1 hour a day on your PC
Baixe o app de treino e use sua própria placa de vídeo. O tempo é contado pelo nosso servidor.|Download the training app and use your own graphics card. Time is counted by our server.
Placar de texto · Wikipedia PT|Text leaderboard · Portuguese Wikipedia
Quem está na frente agora.|Who is ahead right now.
Bits por caractere no teste escondido. Menor é melhor.|Bits per character on the hidden test. Lower is better.
Ver o placar completo|See the full leaderboard
Autor|Author
Parâmetros|Parameters
Ainda não há resultados.|No results yet.
Desafio da semana|Challenge of the week
Toda submissão acende uma parte do Cérebro Coletivo.|Every submission lights up part of the Collective Brain.
Participar do desafio|Join the challenge
O menor modelo que entende português.|The smallest model that understands Portuguese.
Mão aberta segurando uma rede de neurônios|An open hand holding a network of neurons
Mão segurando uma rede de neurônios|A hand holding a network of neurons
Cérebro Coletivo: regiões do cérebro acendendo uma a uma|Collective Brain: brain regions lighting up one by one
Todo modelo é avaliado pelos servidores da Thinking no mesmo conjunto de teste, que ninguém vê. A métrica é|Every model is evaluated by Thinking's servers on the same test set, which nobody sees. The metric is
Estrelas|Stars
Ainda não há resultados nesta modalidade. O primeiro treino concluído aparece aqui.|No results in this modality yet. The first finished training shows up here.
Desafios abertos|Open challenges
Até|Until
A Thinking é grátis.|Thinking is free.
Você treina no seu próprio PC, 1 hora por dia. A gente confere o treino e mantém o placar.|You train on your own PC, 1 hour a day. We check the training and keep the leaderboard.
Grátis|Free
para todo mundo|for everyone
Começar|Get started
Arquiteturas ilimitadas, públicas ou privadas|Unlimited architectures, public or private
Placar, forks e desafios|Leaderboard, forks and challenges
Teste dos modelos no playground|Try models in the playground
Até 2 aparelhos por conta|Up to 2 devices per account
Escola e equipe|School and team
Sob consulta|On request
turmas e laboratórios|classes and labs
Falar com a gente|Talk to us
Prioridade na fila de conferência|Priority in the checking queue
Desafios privados da turma|Private class challenges
Dataset próprio com revisão prioritária|Your own dataset with priority review
Rascunho em linha com a LGPD. Precisa ser revisado por um advogado antes do lançamento.|Draft in line with Brazil's LGPD. It must be reviewed by a lawyer before launch.
O que coletamos|What we collect
Seu e-mail, nome de usuário e, se você entrar pelo GitHub, nome e foto públicos.|Your email, username and, if you sign in with GitHub, your public name and photo.
O que você cria: arquiteturas, comentários, treinos e resultados.|What you create: architectures, brains, comments, trainings and results.
Dados técnicos: IP e navegador das sessões, e o modelo do hardware dos aparelhos de treino local.|Technical data: session IP and browser, and the hardware model of your local training devices.
Para que usamos|What we use it for
Para fazer a plataforma funcionar, proteger contra abuso e fraude nas cotas, e melhorar o serviço. Não vendemos seus dados.|To run the platform, protect it from abuse and quota fraud, and improve the service. We don't sell your data.
Com quem compartilhamos|Who we share it with
Com os provedores que hospedam o serviço (hospedagem do site, banco de dados, armazenamento e envio de e-mail), só o necessário.|With the providers that host the service (site hosting, database, storage and email), only what is needed.
Seus direitos|Your rights
Em Conta você pode baixar todos os seus dados e apagar sua conta. Para outras solicitações, escreva para [E-MAIL DO ENCARREGADO].|Under Account you can download all your data and delete your account. For other requests, write to [DATA OFFICER'S EMAIL].
Cookies|Cookies
Usamos um cookie de sessão, necessário para manter você conectado, e um que guarda o idioma escolhido. Não usamos cookies de anúncio.|We use one session cookie, needed to keep you signed in, and one that remembers your language. We don't use advertising cookies.
na fila|in the queue
rodando agora|running now
Servidor|Server
Situação|State
Nenhum servidor cadastrado.|No servers registered.
No ar|Online
Fora do ar|Offline
Tudo funcionando.|Everything is working.
Os servidores estão fora do ar. O treino no seu PC continua; conferências e gerações esperam na fila.|The servers are offline. Training on your PC goes on; checks and generations wait in the queue.
Rascunho. Precisa ser revisado por um advogado antes do lançamento.|Draft. It must be reviewed by a lawyer before launch.
1. O serviço|1. The service
A Thinking é uma plataforma para criar, treinar e comparar arquiteturas de inteligência artificial. Você precisa ter 13 anos ou mais (ou a idade mínima do seu país) para usar.|Thinking is a platform to create, train and compare artificial intelligence architectures. You must be 13 or older (or your country's minimum age) to use it.
2. Sua conta|2. Your account
Você é responsável pelo que acontece na sua conta. Uma pessoa, uma conta. Criar contas para somar cotas é proibido.|You are responsible for what happens on your account. One person, one account. Creating accounts to add up quotas is forbidden.
3. Seus modelos|3. Your models
As arquiteturas e os modelos que você cria são seus. Ao publicar, você permite que outras pessoas vejam, façam fork e treinem a partir deles dentro da plataforma.|The architectures and models you create are yours. By publishing, you let other people view, fork and train from them inside the platform.
4. Dados e licenças|4. Data and licenses
Você só pode usar dados com licença de uso comercial e precisa cumprir a atribuição exigida. Ao enviar um dataset, você declara que tem os direitos.|You may only use data licensed for commercial use and must follow the required attribution. By uploading a dataset, you state that you hold the rights.
5. Uso proibido|5. Forbidden use
Burlar cotas, o placar, a prova de treino ou a segurança da plataforma.|Cheating quotas, the leaderboard, the proof of training or the platform's security.
Treinar ou gerar conteúdo sexual, conteúdo que imite pessoas reais sem consentimento, ou que viole leis.|Training on or generating sexual content, content that imitates real people without consent, or content that breaks the law.
Usar os servidores para mineração, ataques, spam ou qualquer fim fora do treino de modelos.|Using the servers for mining, attacks, spam or anything other than training models.
6. Cotas e disponibilidade|6. Quotas and availability
A hora diária de treino local pode mudar. Fazemos o possível para manter o serviço no ar, sem garantia de disponibilidade contínua.|The daily hour of local training may change. We do our best to keep the service online, with no guarantee of continuous availability.
7. Encerramento|7. Termination
Podemos suspender contas que violem estes termos. Você pode apagar sua conta a qualquer momento em Conta.|We may suspend accounts that break these terms. You can delete your account at any time under Account.
de reputação ·|reputation ·
seguidores · segue|followers · following
Cérebros e mundos|Brains and worlds
Nenhuma criação pública ainda.|No public creations yet.
em desafios do dia|in daily challenges
recorde|record
recordes|records
curtidas ·|likes ·
remixes|remixes
Arquiteturas|Architectures
Nenhuma arquitetura pública ainda.|No public architectures yet.
Cérebro de tamanho #|Brain of size #
Dataset não encontrado|Dataset not found
Licença fora da lista permitida|License not on the allowed list
Denúncia não encontrada|Report not found
Use "banir" para uma conta|Use "ban" for an account
Conta não encontrada|Account not found
Só administradores|Admins only
Pessoa não encontrada|Person not found
E-mail ou senha incorretos|Wrong email or password
Já existe uma conta com esse e-mail. Use “Entrar”.|There is already an account with that email. Use “Sign in”.
Essa licença não permite uso comercial. A Thinking só aceita licenças da lista.|That license doesn't allow commercial use. Thinking only accepts licenses on the list.
Você não pode seguir a si mesmo|You can't follow yourself
Trabalho não encontrado|Job not found
Esse trabalho já terminou|That job is already finished
Espere a geração anterior terminar.|Wait for the previous generation to finish.
Esse modelo ainda não tem um treino concluído|That model has no finished training yet
Sua hora de treino de hoje acabou. Volta amanhã à meia-noite (horário de Brasília).|Your training hour for today is over. It resets at midnight (Brasília time).
Dataset não disponível para treino local|Dataset not available for local training
Esse nome de usuário já existe|That username is taken
Moderação|Moderation
Comunidade|Community
Desafio · termina|Challenge · ends
· prêmio|· prize
Limite:|Limit:
parâmetros.|parameters.
Enviar uma arquitetura|Submit an architecture
Acontecendo agora|Happening now
Ainda está quieto por aqui.|It's still quiet here.
e chegou a|and reached
Quem está criando|Who is creating
pontos|points
criou|created
publicou|published
treinou|trained
fez fork de|forked
deu estrela em|starred
comentou em|commented on
Conta|Account
Editor|Editor
Nova arquitetura|New architecture
Laboratório|Lab
Comece de um modelo de partida|Start from a starter model
Suas arquiteturas|Your architectures
Você ainda não criou nenhuma. Escolha um modelo de partida acima ou faça um fork em|You haven't created any yet. Pick a starter model above or fork one in
Sua cota|Your quota
min de treino hoje|min of training today
Painel|Dashboard
Olá|Hello
Você tem|You have
minutos de treino no PC hoje.|minutes of PC training today.
Primeiro passo|First step
Comece pelo modelo do David e mude uma peça.|Start with David's model and change one piece.
O Thinking-Lite tem 8,7 M de parâmetros e 1,576 BPC. Faça um fork, troque um bloco e veja se você chega mais longe.|Thinking-Lite has 8.7 M parameters and 1.576 BPC. Fork it, swap a block and see if you can go further.
Usar o Thinking-Lite|Use Thinking-Lite
Começar do zero|Start from scratch
Ver todas|See all
Ver todos|See all
Treinos recentes|Recent trainings
Nenhum treino ainda.|No trainings yet.
Treinar agora|Train now
Desafio · até|Challenge · until
Participar|Join
Na comunidade|In the community
Siga pessoas para ver o que elas estão criando.|Follow people to see what they are creating.
Trabalho|Job
Conferência do treino no PC|PC training check
Geração|Generation
Converse e gere com qualquer modelo treinado: os seus e os públicos.|Chat and generate with any trained model: yours and the public ones.
Nenhum modelo treinado ainda.|No trained models yet.
Treinar um modelo|Train a model
Crie uma arquitetura antes de treinar.|Create an architecture before training.
Treino|Training
Treinos|Trainings
Novo treino|New training
Tipo|Type
Resultado|Result
Avaliação|Evaluation
O servidor está fora do ar.|The server is offline.
Ele pode estar acordando. Espere um minuto e tente de novo.|It may be waking up. Wait a minute and try again.
Tentar de novo|Try again
Monte, treine e compare arquiteturas de IA leves.|Build, train and compare light AI architectures.
Meus treinos|My trainings
Essa página não existe.|That page doesn't exist.
Voltar ao início|Back to the start
Sem internet por enquanto.|No internet for now.
Seus treinos continuam rodando nos nossos servidores. Assim que a conexão voltar, é só recarregar.|As soon as the connection is back, just reload.
seu plano|your plan
min|min
de treino no PC hoje|of PC training today
Perfil|Profile
Nome|Name
Nome de usuário|Username
Bio|Bio
Salvar perfil|Save profile
Perfil salvo.|Profile saved.
Aparelhos de treino|Training devices
Até 2 aparelhos. O app de treino está na pasta|Up to 2 devices. The training app is in the folder
do projeto. Instale, rode|of the project. Install it, run
e digite o código.|and type the code.
Nenhum aparelho ligado.|No device connected.
Remover|Remove
Gerar código de pareamento|Generate pairing code
Digite no app de treino (vale 10 minutos):|Type it in the training app (valid for 10 minutes):
Seus dados (LGPD)|Your data (LGPD)
Baixar meus dados|Download my data
Sair da conta|Sign out
Para apagar tudo, digite|To delete everything, type
Apagar conta|Delete account
Equipe|Team
Escola|School
ainda não usado|not used yet
Licença declarada:|Declared license:
abrir a fonte e conferir|open the source and check
Nada pendente.|Nothing pending.
Motivo:|Reason:
Usuário|User
Plano|Plan
Mudar plano|Change plan
Aprovar para todos|Approve for everyone
Aprovar só para o dono|Approve for the owner only
Recusar|Refuse
Esconder|Hide
Banir conta|Ban account
Ignorar|Dismiss
Plano atualizado.|Plan updated.
Bloco ×|Block ×
Nome da arquitetura|Architecture name
Visual|Visual
Configuração|Configuration
Entrada + embedding|Input + embedding
editar|edit
Configuração em JSON|Configuration as JSON
Aplicar configuração|Apply configuration
Tokenizador|Tokenizer
BPE de 4096 tokens (≈3 caracteres por token)|BPE with 4096 tokens (≈3 characters per token)
Normalização|Normalization
Usar os mesmos pesos do embedding (economiza|Reuse the embedding weights (saves
Bloco selecionado|Selected block
Clique num bloco para ver e mudar o que ele faz.|Click a block to see and change what it does.
O que vai acontecer|What will happen
] por camada ·|] per layer ·
camadas|layers
ativos por token)|active per token)
treino: ~|training: ~
MB · rodar: ~|MB · running: ~
25 M tokens:|25 M tokens:
em uma GPU média ·|on an average GPU ·
só na CPU|on CPU only
Descrição|Description
Pública (aparece em Explorar e pode receber forks)|Public (shows up in Explore and can be forked)
Janela|Window
Posição rotativa (RoPE)|Rotary position (RoPE)
Ativação|Activation
Ordens (separe por vírgula)|Orders (separate with commas)
Cada posição olha para as anteriores e decide o que importa. É o bloco mais caro com contexto longo; uma janela deslizante corta o custo.|Each position looks at the earlier ones and decides what matters. It is the most expensive block with long context; a sliding window cuts the cost.
Processa cada posição sozinha, aumentando e voltando a dimensão. É onde fica boa parte do conhecimento.|Processes each position on its own, expanding and shrinking the dimension. A good part of the knowledge lives here.
Memória que passa de um passo ao outro, com custo fixo. Boa para sequências longas como áudio.|Memory passed from one step to the next, at fixed cost. Good for long sequences such as audio.
Olha só os últimos tokens. Barata e ótima para padrões locais (sílabas, pixels vizinhos, ondas de som).|Looks only at the latest tokens. Cheap and great for local patterns (syllables, nearby pixels, sound waves).
Vários MLPs especialistas; cada token usa só os melhores. Mais parâmetros sem gastar mais por token.|Several expert MLPs; each token uses only the best ones. More parameters without spending more per token.
Pega os últimos 2 a 8 tokens, faz um hash e busca um vetor numa tabela. É a memória de contagens, sem custo de processamento.|Takes the last 2 to 8 tokens, hashes them and looks up a vector in a table. It is a counting memory with no processing cost.
Repete os blocos de dentro várias vezes, cada um com conexão residual e normalização.|Repeats the blocks inside several times, each with a residual connection and normalization.
ainda não salva|not saved yet
· alterações não salvas|· unsaved changes
Modo do editor|Editor mode
Salvando…|Saving…
Salvar versão|Save version
Criar arquitetura|Create architecture
Mapa da arquitetura|Architecture map
JSON inválido|Invalid JSON
Propriedades|Properties
Dimensão do modelo|Model dimension
Contexto (tokens)|Context (tokens)
Mover para cima|Move up
Mover para baixo|Move down
Qual é a ideia desta arquitetura?|What is the idea behind this architecture?
Repetições|Repeats
Cabeças de atenção|Attention heads
Expansão (×)|Expansion (×)
Unidades de memória|Memory units
Tamanho do kernel|Kernel size
Especialistas|Experts
Especialistas por token|Experts per token
Linhas da tabela por ordem|Table rows per order
Ver modelo|See model
Cancelar|Cancel
passos de treino|training steps
Pronto! Resultado no teste escondido:|Done! Result on the hidden test:
O treino não passou na conferência:|The training did not pass the check:
O trabalho falhou:|The job failed:
Curva de aprendizado|Learning curve
Carregando|Loading
Conferência do treino feito no PC|Check of the training done on your PC
Na fila: # na sua frente|In the queue: # ahead of you
Esperando um servidor livre|Waiting for a free server
erro desconhecido|unknown error
perda no treino (bits)|training loss (bits)
Na fila|Queued
Treinando|Training
Concluído|Done
Falhou|Failed
Cancelado|Canceled
As métricas aparecem aqui assim que o treino começar.|Metrics show up here as soon as training starts.
Seu nome|Your name
Seu e-mail|Your email
voce@exemplo.com|you@example.com
Senha|Password
(pelo menos 8 caracteres)|(at least 8 characters)
Senha (pelo menos 8 caracteres)|Password (at least 8 characters)
Entrar com GitHub|Sign in with GitHub
Criar conta|Create account
Aguarde…|Please wait…
Pensando|Thinking
Modelo|Model
Comece o texto|Start the text
Criatividade (|Creativity (
Tamanho (|Length (
Resposta|Answer
O resultado aparece aqui.|The result shows up here.
A geração falhou|Generation failed
Demorou demais. Tente de novo em instantes.|It took too long. Try again in a moment.
Gerando…|Generating…
Gerar|Generate
Imagem gerada pelo modelo|Image generated by the model
Instale a Thinking|Install Thinking
Abre como app, mais rápido, e avisa quando seu treino terminar.|Opens like an app, faster, and tells you when your training ends.
Instalar|Install
Agora não|Not now
Instalar o app|Install the app
O treino roda no seu PC. Você tem|Training runs on your PC. You have
hoje (1 h por dia).|today (1 h a day).
Ainda não há dataset liberado para|There is no cleared dataset yet for
. Veja os que estão em revisão em|. See the ones under review in
Lote (diminua se faltar memória)|Batch (lower it if you run out of memory)
Baixe o|Download the
app de treino|training app
Ligue o seu PC à conta em|Connect your PC to your account in
Conta › Aparelhos|Account › Devices
Rode o comando abaixo.|Run the command below.
O app pede um ticket a cada 5 minutos e para quando sua hora do dia acaba. No fim, ele envia o modelo e a Thinking confere o treino antes de colocar no placar.|The app asks for a ticket every 5 minutes and stops when your daily hour is over. At the end it uploads the model and Thinking checks the training before it enters the leaderboard.
Estimativa|Estimate
memória de treino: ~|training memory: ~
As estimativas são aproximadas e dependem do seu PC.|Estimates are approximate and depend on your PC.
Copiado|Copied
Copiar comando|Copy command
Nenhum comentário ainda.|No comments yet.
Comentar|Comment
Publicar comentário|Post comment
Entre para comentar|Sign in to comment
Denúncia enviada|Report sent
Denunciar|Report
Com estrela|Starred
Dar estrela|Star
Fazer fork|Fork
Copiando…|Copying…
Seguindo|Following
Seguir|Follow
Sugestões, perguntas, resultados…|Suggestions, questions, results…
O que há de errado? (a equipe vai revisar)|What is wrong? (the team will review it)
Sem permissão|Not allowed
bytes UTF-8 (256) ou BPE de 4096 tokens|UTF-8 bytes (256) or BPE with 4096 tokens
bytes UTF-8 (256)|UTF-8 bytes (256)
pixels de 8 bits em ordem de varredura (32×32 ou 64×64)|8-bit pixels in scan order (32×32 or 64×64)
amostras μ-law de 8 bits a 8 kHz|8-bit μ-law samples at 8 kHz
quadros 32×32 de 8 bits, em sequência|8-bit 32×32 frames, in sequence
valores quantizados em 256 níveis|values quantized into 256 levels
bytes de texto + pixels, com separadores|text bytes + pixels, with separators
bits/amostra|bits/sample
bits/valor|bits/value
bits/unidade|bits/unit
Seu PC (só CPU)|Your PC (CPU only)
Seu PC (GPU média)|Your PC (average GPU)
A rede do David: transformer de 4 camadas, 384 de dimensão, BPE de 4096 tokens. 1,576 BPC na Wikipedia em português.|David's network: a 4-layer transformer, 384 dimensions, BPE with 4096 tokens. 1.576 BPC on Portuguese Wikipedia.
Híbrido de bytes|Byte hybrid
Lê bytes direto, com n-gramas por hash (a memória do modelo de contagens) antes das camadas de atenção.|Reads bytes directly, with hashed n-grams (the counting model's memory) before the attention layers.
Gera imagens 32×32 pixel a pixel, com convolução e atenção.|Generates 32×32 images pixel by pixel, with convolution and attention.
Voz Recorrente|Recurrent Voice
Áudio μ-law a 8 kHz com memória recorrente (GRU) e mistura de especialistas.|8 kHz μ-law audio with recurrent memory (GRU) and a mixture of experts.
Modelos de partida oficiais da plataforma.|The platform's official starter models.
Arquitetura não encontrada|Architecture not found
Entre na sua conta para continuar|Sign in to continue
Dados inválidos|Invalid data
Erro interno|Internal error
Muitas tentativas. Espere um pouco e tente de novo.|Too many attempts. Wait a little and try again.
CC0 (domínio público)|CC0 (public domain)
Domínio público|Public domain
Licenças NC (não comercial), ND (sem derivados), "somente pesquisa" ou sem licença não são aceitas.|NC (non-commercial), ND (no derivatives), "research only" or unlicensed data is not accepted.
Wikipedia em português|Portuguese Wikipedia
Artigos da Wikipedia em português, limpos. É o mesmo tipo de texto em que o modelo do David foi treinado.|Clean articles from the Portuguese Wikipedia. The same kind of text David's model was trained on.
Colaboradores da Wikipedia, CC BY-SA 4.0|Wikipedia contributors, CC BY-SA 4.0
~1,1 GB de texto|~1.1 GB of text
Wikipedia em inglês (amostra)|English Wikipedia (sample)
Amostra de artigos da Wikipedia em inglês, para modelos bilíngues.|A sample of English Wikipedia articles, for bilingual models.
~2 GB de texto|~2 GB of text
FineWeb-2 (português)|FineWeb-2 (Portuguese)
Páginas da web filtradas por qualidade, parte em português do FineWeb-2.|Web pages filtered for quality, the Portuguese part of FineWeb-2.
Hugging Face, ODC-By 1.0 (sujeito aos termos do Common Crawl)|Hugging Face, ODC-By 1.0 (subject to Common Crawl's terms)
vários GB|several GB
Textos em domínio público e com licenças abertas reunidos pela Pleias, em vários idiomas.|Public domain and openly licensed texts gathered by Pleias, in several languages.
Pleias e fontes originais (conferir licença por subconjunto)|Pleias and original sources (check the license per subset)
trilhões de tokens|trillions of tokens
Mozilla Common Voice (português)|Mozilla Common Voice (Portuguese)
Gravações de voz doadas por voluntários, com transcrição.|Voice recordings donated by volunteers, with transcripts.
Audiolivros em inglês do LibriVox, alinhados com o texto.|English audiobooks from LibriVox, aligned with the text.
12 milhões de imagens em domínio público com legendas.|12 million public domain images with captions.
12 M imagens|12 M images
Vídeos CC0 do Wikimedia Commons|CC0 videos from Wikimedia Commons
Clipes curtos do Wikimedia Commons marcados como CC0 ou domínio público, reduzidos para 32×32.|Short Wikimedia Commons clips marked CC0 or public domain, reduced to 32×32.
Autores no Wikimedia Commons|Authors on Wikimedia Commons
a definir|to be defined
Menor BPC com até 5 M de parâmetros|Lowest BPC with up to 5 M parameters
Treine na Wikipedia em português com no máximo 5 milhões de parâmetros. Vence o menor BPC no teste escondido.|Train on the Portuguese Wikipedia with at most 5 million parameters. The lowest BPC on the hidden test wins.
Melhor modelo bilíngue até 10 M|Best bilingual model up to 10 M
Some o BPC em português e em inglês. Vence a menor soma.|Add the BPC in Portuguese and in English. The lowest sum wins.
Destaque no placar|A highlight on the leaderboard
: quantos bits o modelo precisa, em média, para prever cada unidade. Menor é melhor. Empates vão para o modelo menor.|: how many bits the model needs, on average, to predict each unit. Lower is better. Ties go to the smaller model.
CC0 (domínio público) · ODC Public Domain · Domínio público · CC BY 4.0 · CC BY-SA 4.0 · CC BY-SA 3.0 · ODC Attribution · MIT · Apache 2.0 · BSD 3-Clause|CC0 (public domain) · ODC Public Domain · Public domain · CC BY 4.0 · CC BY-SA 4.0 · CC BY-SA 3.0 · ODC Attribution · MIT · Apache 2.0 · BSD 3-Clause
1 hora por dia de treino no seu PC|1 hour a day of training on your PC
: olha para trás na sequência. Escolha o número de cabeças e, se quiser, uma janela deslizante para gastar menos.|: looks back along the sequence. Choose the number of heads and, if you like, a sliding window to spend less.
: a parte que “pensa” sobre cada posição. SwiGLU costuma ser melhor; GELU é mais barato.|: the part that “thinks” about each position. SwiGLU is usually better; GELU is cheaper.
: carrega um resumo do passado, com custo fixo por passo.|: carries a summary of the past, at a fixed cost per step.
: olha só alguns tokens para trás. Ótima para áudio e imagem.|: looks only a few tokens back. Great for audio and images.
: vários MLPs; cada token usa só alguns. Mais parâmetros sem mais custo.|: several MLPs; each token uses only a few. More parameters at no extra cost.
: a memória do modelo de contagens original, dentro da rede. Quase não custa processamento.|: the memory of the original counting model, inside the network. It costs almost no processing.
: agrupa blocos e repete N vezes, cada um com conexão residual e norma.|: groups blocks and repeats them N times, each with a residual connection and a norm.
: todo treino roda no seu computador, 1 hora por dia, com o app de treino. Veja|: all training runs on your computer, 1 hour a day, with the training app. See
: conferem os treinos, calculam a nota do placar e geram as respostas do playground.|: check the trainings, compute the leaderboard score and generate the playground answers.
, nos cabeçalhos|, in the headers
: não entra no placar, não pode ser publicado nem continuar nos servidores. E como cada pessoa cria a própria arquitetura do zero, o modelo é sempre seu.|: it can't enter the leaderboard, be published or continue on the servers. And since each person builds their own architecture from scratch, the model is always yours.
Memória|Memory
Convolução|Convolution
por @|by @
fork de thinking-lite|fork of thinking-lite
agora mesmo|just now
há # min|# min ago
há # h|# h ago
há # d|# d ago
hoje|today
`;

export const INGLES = new Map<string, string>(
  TEXTO.split('\n').filter((l) => l.includes('|')).map((l) => [l.slice(0, l.indexOf('|')), l.slice(l.indexOf('|') + 1)]),
);

export const PADROES: [RegExp, string][] = [
  [/^(\d+) cabeças · janela (\d+)$/, '$1 heads · window $2'],
  [/^(\d+) cabeças$/, '$1 heads'],
  [/^(\d+) unidades$/, '$1 units'],
  [/^(\d+) especialistas · top (\d+)$/, '$1 experts · top $2'],
  [/^ordens (.+)$/, 'orders $1'],
  [/^N-gramas \((.+)\)$/, 'N-grams ($1)'],
  [/^(\d+) dimensões por cabeça$/, '$1 dimensions per head'],
  [/^(\d+) não é divisível por (\d+)$/, '$1 is not divisible by $2'],
  [/^fork de (.+)$/, 'fork of $1'],
  [/^A cota de 60 minutos fica no nosso banco de dados.*$/, "The 60-minute quota lives in our database and resets at midnight, Brasília time. Changing your PC's clock changes nothing; if the clock is very wrong, the app won't even connect."],
  [/^usado em (.+)$/, 'used on $1'],
  [/^Prêmio: (.+)\.$/, 'Prize: $1.'],
  [/^Salvo · versão (\d+)$/, 'Saved · version $1'],
  [/^versão (\d+)$/, 'version $1'],
  [/^Cérebro de tamanho (\d+) · (\d+) curtidas · (\d+) remixes$/, 'Brain of size $1 · $2 likes · $3 remixes'],
  [/^Datasets esperando revisão \($/, 'Datasets waiting for review ('],
  [/^Denúncias abertas \($/, 'Open reports ('],
  [/^Você não pode seguir a si mesmo$/, "You can't follow yourself"],
];
