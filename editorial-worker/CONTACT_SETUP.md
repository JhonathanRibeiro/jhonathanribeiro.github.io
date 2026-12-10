# Ativação única — contato, Firestore e PDF por e-mail

O Worker valida Turnstile, recalcula o orçamento a R$130/h e encaminha dados estruturados ao Apps Script. O script registra em contactRequests/{referência} no Firestore e envia a mensagem por MailApp. Orçamentos têm PDF gerado no servidor, sem receber HTML do visitante. Não há escrita pública direta no banco. O destinatário e segredo ficam apenas nas configurações privadas.

1. Acesse https://script.google.com/ com a conta proprietária do projeto Firebase. Crie um projeto, cole google-mail-relay.gs em Código.gs.
2. Nas configurações do projeto, marque Mostrar arquivo de manifesto appsscript.json. Substitua seu conteúdo pelo manifesto neste diretório. A conta que executa o script deve ter acesso IAM de escrita/leitura no Firestore do projeto portfolio-jhonathan-ribe-3e374 (por exemplo, Datastore User). A API Cloud Firestore deve estar habilitada.
3. Em Propriedades do script, cadastre CONTACT_TO (e-mail privado) e CONTACT_SCRIPT_SECRET (valor aleatório de pelo menos 32 caracteres). Não compartilhe o segredo.
4. Implante como aplicativo da Web, execute como você, acesso Qualquer pessoa. Autorize as permissões; copie a URL /exec. Se já implantado, edite a implantação para uma nova versão.
5. No Worker jr-editorial, Settings > Runtime variables and secrets, configure CONTACT_SCRIPT_URL e CONTACT_SCRIPT_SECRET como Secrets. Use o mesmo segredo. Configure TURNSTILE_SITE_KEY (Variable) e TURNSTILE_SECRET_KEY (Secret) de um widget Turnstile para jhonathanribeiro.github.io.
6. Publique as regras firestore.rules revisadas no console Firebase, preservando as demais regras. Elas permitem leitura de contactRequests apenas ao administrador com Google+TOTP e negam escrita por clientes. A escrita do Apps Script usa IAM.
7. Teste contato e proposta, confira documento no Firestore, e-mail e PDF. Se a entrega falhar, o documento fica pending ou sending (estado de entrega incerta); não há reenvio automático neste momento. Não exponha credenciais nem dados de visitantes no GitHub.

Cronograma: segunda a sexta, 3h/dia, sem feriados; data solicitada pode cair no fim de semana e a contagem começa no próximo dia útil. Mínimo absoluto 100h, aumentado conforme escopo. Consultoria a combinar.
Endpoint público validado na página de teste histórica: `https://jr-editorial.rjhonathanribeiro.workers.dev`. O subdomínio inclui o prefixo `r`. Use `GET /contact-config` com Origin do site e `POST /contact`; não exponha os segredos do Apps Script no frontend.
