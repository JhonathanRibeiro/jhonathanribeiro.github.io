# Portfólio profissional

Site estático com GitHub Pages. Não exige servidor dedicado.

## Executar localmente
Use a branch `master` atualizada. Abra a pasta do repositório como raiz do VS Code e inicie o Live Server, ou execute `python3 -m http.server 5500` dentro dela. Acesse `http://127.0.0.1:5500/#/inicio`. A entrada pública também resolve CSS, scripts e imagens quando o Live Server está na pasta pai e a URL contém o nome do repositório. Para testar o painel administrativo e as rotas auxiliares, prefira servir o repositório na raiz; autenticação Firebase e serviços externos ainda dependem de domínios autorizados.

## Administração
Acesse `/#/admin` diretamente. Login Google, UID autorizado e TOTP. O UID foi transcrito da captura do proprietário: **confirme no Firebase Authentication > Users antes de publicar regras**. Não use o e-mail de login como contato público sem autorização.

## Firebase: configuração obrigatória antes de publicar
1. Confirme projeto, UID, Google provider e domínio autorizado.
2. Ative Identity Platform e TOTP MFA; confira requisitos de faturamento. Não compartilhe chaves TOTP.
3. Crie Firestore em modo produção e publique `firestore.rules` no console (ou CLI autenticado). Publique `storage.rules` somente se Storage estiver ativo. Não habilite regras de teste.
4. Exporte backup de coleções antigas antes de migrar. Esta versão usa privateContent e publicContent (documentos por categoria). Não importa automaticamente dados de coleções antigas. O primeiro salvamento inicializa as projeções públicas e privadas; revise os dados antes disso.
5. Teste com conta autorizada, outra conta e usuário anônimo. Teste publicação/despublicação, recarga, exclusão e escrita direta sem MFA. A confirmação do segundo fator depende do token real. Não considere a segurança validada até executar estes testes.
6. Confirme que as estimativas econômicas e informações corporativas estão autorizadas para publicação.

## Limitações
- Conteúdo inicial estático permanece disponível como fallback; não use dados confidenciais no repositório público. Registros não identificados são ocultos na UI, não secretos.
- A edição das coleções publicadas atualiza listas e áreas vinculadas; os textos dos estudos de caso ainda são estáticos. Revisar sincronização completa antes de declarar CMS finalizado.
- Currículo HTML imprimível: substituir por PDF oficial se disponível. Tradução parcial. Rotas hash ainda limitam SEO individual.
- Não foram executados testes de navegador ou Firebase real neste ambiente.


## CMS e Analytics (Spark)
- Menu Páginas do site: edite textos, destinos de botões, visibilidade de seções estáticas, blocos adicionais e menu público. Listas de artigos, projetos, formação, experiências e contatos possuem cadastros próprios. Não é um construtor arbitrário de componentes/rotas.
- Perfil: escolha foto local ou URL com CORS; recorte e comprima até ~110 KB de data URL, salvo no documento de perfil. Cloud Storage exige Blaze; referências externas de mídia funcionam no Spark.
- Google Analytics 4: crie propriedade e fluxo Web, use origem https://jhonathanribeiro.github.io, configure fuso America/Sao_Paulo. Desative medição automática de alterações de histórico (o site envia page_view manual); preferencialmente desative sinais de anúncios. Cole o ID G-... no menu Acessos. Para relatórios, ative Google Analytics Data API no Cloud Console e crie cliente OAuth tipo Aplicativo Web com origem JavaScript https://jhonathanribeiro.github.io; configure tela de consentimento e usuário de teste caso necessário. Informe ID de propriedade e Client ID no admin. Não use client secret nem chave de conta de serviço. Consentimento analytics é opcional para visitantes. Métricas não são retroativas e podem ter atraso.
- Artigos: por padrão, compatibilidade com o formato anterior (array por documento, teto preventivo 750.000 bytes). A migração opcional para um documento por artigo exige que o proprietário publique a versão atual de firestore.rules pelo console. Exporte backup JSON primeiro, clique em Migrar no menu Artigos e valide publicação, despublicação e acesso público. A migração usa batch atômico; se as regras negarem o novo caminho, nada será gravado. O índice público contém apenas metadados de artigos publicados. O corpo é consultado ao abrir o artigo. Não reverter as regras antigas depois de migrar. Não alteramos o UID, login ou MFA.

## Artigos no GitHub (nova arquitetura)
Os três artigos estáticos iniciais foram extraídos para `articles/*.html` e `articles/index.json`. O índice começa em modo de transição: se houver conteúdo anterior no Firestore, ele continua visível até a migração explícita, para não substituir edições não verificadas. No admin, Artigos → Preparar ativação e migrar publicados gera um pacote contendo somente os publicados efetivos. O publicador independente `/publicador/` confirma o commit no GitHub. Depois do deploy o índice passa a ser fonte oficial. As gravações de artigos não usam mais Firestore; os documentos antigos permanecem intocados como backup. Rascunhos ficam no IndexedDB local, não sincronizam entre dispositivos e precisam de exportação de backup. O publicador usa token fine-grained de curta duração com Contents: Read and write, apenas neste repositório, inserido na página isolada, nunca no admin, Firestore, repositório ou chat. Ele cria um commit atômico (arquivos e índice), sem force push, rejeitando revisões antigas. O GitHub Pages continua com seus limites próprios; use imagens compactadas e vídeos externos. Publicar conteúdo implica histórico Git público; excluir não apaga esse histórico.


## Sessão administrativa de 24 horas
O Firebase Auth usa browserLocalPersistence e restaura a sessão no carregamento da rota administrativa. A expiração absoluta é calculada pelo auth_time do token Firebase; recarregar a página não estende a validade. O botão Sair e a expiração removem a sessão pelo SDK. A configuração GA4 é armazenada em privateContent/settings, com apenas o ID de medição projetado para publicContent/settings. O token OAuth de leitura do GA4 permanece em memória e expira separadamente. Para impor o mesmo limite no servidor, publique a versão atual de firestore.rules (e storage.rules apenas se usar Storage) no console e teste. A alteração do repositório não publica as regras Firebase automaticamente.


## Dashboards GA4
A Visão geral administrativa possui abas Visão geral, Acessos, Audiência, Conteúdo, Aquisição, Tecnologia, Eventos e Tempo real. Configuração Analytics fica na seção Sistema; os identificadores existentes continuam em Firestore. Relatórios usam OAuth analytics.readonly em memória, com consultas sob demanda e filtros de período. A autorização expira independentemente da sessão Firebase. Eventos principais dependem da configuração do GA4; não há dados demográficos identificáveis nem garantia de cobertura de visitas sem consentimento. Resultados vazios e erros parciais são mostrados separadamente.


## Publicação direta (instalação única)
O fluxo de exportação de JSON foi substituído, para catálogos ativos, pelo Worker descrito em editorial-worker/README.md. A URL da API fica nas configurações privadas Firestore; a chave da GitHub App fica somente nos secrets do Worker. O editor utiliza o login Firebase existente. Sem conexão configurada, publicação é bloqueada, mas rascunhos locais continuam funcionando. A implantação da API e instalação da App exigem autorização do proprietário.
