# Simulador comercial privado

## Fluxo

1. A solicitação inicial chega pelo formulário de contato existente. Após qualificar o cliente, o admin (Google + TOTP) gera o convite no painel (Gestão → Convites de orçamento), informando nome, empresa e e-mail. Com `sendEmail: true`, o convite é enviado por e-mail ao cliente; o link também é exibido uma única vez no painel para cópia manual.
2. O link usa token aleatório de 256 bits (só o hash SHA-256 fica no servidor) e expira em exatamente 48 horas. Gerar um novo convite para o mesmo e-mail (issue/reissue) revoga os convites ativos anteriores desse e-mail.
3. Ao abrir o link e informar o e-mail cadastrado (`open`), o cliente recebe um código de 6 dígitos nesse e-mail (validade de 10 minutos, máximo de 5 tentativas, reenvio com cooldown de 60s e teto de 5 envios/hora). Isso prova a posse da caixa postal.
4. `verify` troca o código por uma sessão temporária (token aleatório, só o hash é armazenado), válida até a expiração do convite ou 2 horas, o que for menor. `estimate` e `submit` exigem `secret + email + session`. Erros de acesso são genéricos (sem indicar se falhou segredo, e-mail, código ou sessão).
5. No `submit` (idempotente), o admin recebe e-mail com resumo e total, e o cliente recebe confirmação. Falha de e-mail não quebra a operação e fica registrada em `mailStatus` do convite e nos eventos.

## Rotas (`POST /quote-private/...`)

Admin (Firebase Google + TOTP, uid registrado na auditoria):

- `pricing` — salva a precificação (JSON cru ou `{ pricing: ... }`), incrementando a versão, guardando autor/data e snapshot da versão anterior (últimas 10). Valores nunca vão ao catálogo público.
- `pricing-get` — precificação atual, versão, autor/data e histórico resumido.
- `list` — convites ordenados por criação (desc), paginação `limit`/`offset` (teto 500), indicadores agregados (total, ativos, expirados, revogados, submissões, acessos, por status), status comercial, notas, eventos, falhas e auditoria recente.
- `issue` / `reissue` — `{ name, company, email, sendEmail? }`; revoga convites ativos anteriores do mesmo e-mail.
- `revoke` — `{ id }`, efeito imediato (também invalida código e sessão).
- `status` — `{ id, status, notes? }` com auditoria (uid, data, de/para). Status: `pendente`, `aprovado`, `convite_enviado`, `simulacao_iniciada`, `orcamento_recebido`, `em_negociacao`, `fechado`, `nao_fechado`, `arquivado`. Transições automáticas: emissão → `convite_enviado`, código verificado → `simulacao_iniciada`, envio → `orcamento_recebido` (nunca sobrescrevem `fechado`/`nao_fechado`/`arquivado`).
- `purge` — apaga convites expirados/revogados há mais de 180 dias (retenção LGPD) e buckets de rate limit vencidos; retorna a contagem.

Cliente (sem login, com o segredo do link):

- `open` — `{ secret, email }` → envia o código e retorna catálogo sem preços, `codeSent`/`mailStatus` e validades.
- `verify` — `{ secret, email, code }` → `{ session, sessionExpires, catalog, expires }`.
- `estimate` — `{ secret, email, session, selection, start }` → estimativa calculada no servidor.
- `submit` — idem + `{ brief, consent: true }`; grava a versão da precificação usada (`pricingVersion`).

## Proteções

- Rate limit no Durable Object: `open`/`verify` com no máximo 10 falhas em 15 minutos por IP (`CF-Connecting-IP`, armazenado só como hash) e por convite, com lockout temporário de 15 minutos (HTTP 429 genérico). `estimate`: máximo de 120/hora por convite (só contador, sem evento por simulação).
- Falhas de acesso ficam em lista separada (últimas 50) + contador total, sem apagar o histórico de eventos relevantes (últimos 200 por convite). Auditoria global das ações admin: últimos 500 registros, sem tokens/códigos.
- Corpo das rotas quote: `Content-Type: application/json` obrigatório e limite de 128 KiB lido em streaming.
- Precificação validada e saneada no servidor (tipos/tamanhos de label/description, pacotes e extras exclusivos por produto, consultoria sem pacotes/extras e com taxa/mínimo obrigatórios). Campos desconhecidos são descartados, não armazenados.

## E-mails e o relay (limitação atual)

Os e-mails reutilizam o relay de contato (Apps Script/Gmail, `CONTACT_SCRIPT_URL`/`CONTACT_SCRIPT_SECRET`):

- **Notificação ao admin** (orçamento recebido): usa o formato de contato que o relay atual já aceita (`kind: "contact"`, `reference`/`name`/`company`/`replyTo`/`message`, mais `subject`/`body`/`mailKind`), com `replyTo` = cliente. Funciona com o relay como está. Obs.: o relay grava cada referência em `contactRequests` no Firestore, então essas notificações também aparecem lá.
- **E-mails ao cliente** (convite, código, confirmação): enviados com `kind: "quote-mail"` e campos `to`/`subject`/`body` (além dos campos de contato). **O relay atual rejeita kinds desconhecidos e só envia para o e-mail fixo do admin**, então esses e-mails retornam `mailStatus: "failed"` até o Apps Script ser atualizado para: aceitar `kind: "quote-mail"`, validar `to` como e-mail, enviar para `to` com `subject`/`body` recebidos e responder `{ ok: true, mailSent: true }`. Não foi usado o formato de contato para o cliente porque ele entregaria código/link na caixa do admin, não na do cliente. **Sem essa atualização do relay, o cliente não recebe o código e o fluxo de verificação fica bloqueado** — atualize o Apps Script antes de implantar esta versão do Worker (ou imediatamente depois, sabendo que convites abertos nesse intervalo falham no código e podem ser reabertos para reenvio).

## Ativação

O código na master não implanta automaticamente o Worker existente.

1. No clone local atualizado, execute `cd editorial-worker && npm install && npm test && npm run check`.
2. Atualize o Apps Script do relay para aceitar `kind: "quote-mail"` (acima) e publique a nova versão do script, preservando `CONTACT_SCRIPT_SECRET`/`CONTACT_TO`.
3. Com a conta Cloudflare já autorizada, execute `npx wrangler login` e `npm run deploy` (o `predeploy` roda testes e checks antes). O binding `QUOTE_VAULT` usa Durable Object com armazenamento SQLite; preserve os secrets do contato e da publicação editorial. A precificação já salva no formato antigo é lida como versão 1 e migrada na próxima gravação.
4. Se a precificação ainda não estiver configurada, recupere as regras anteriores com `node editorial-worker/export-private-pricing.mjs "$HOME/jr-pricing-private.json"` na raiz do repositório e importe o JSON no painel. Nunca coloque esse JSON no Git, no diretório publicado ou em link público.

## Aceite em produção

- Anônimo e convite inexistente: API recusa com erro genérico; nenhuma tabela comercial ou valor retornado.
- Conta não administrativa: rotas admin recusam.
- Admin Google + TOTP: salvar/ler precificação (versão incrementa), criar convite com e-mail, listar com indicadores, mudar status/notas, revogar, purge.
- Cliente: abrir link, receber o código, verificar, montar serviços, comparar estimativa, imprimir, enviar e receber confirmação; admin recebe a notificação.
- Reemissão para o mesmo e-mail revoga o convite anterior; expiração após 48h; revogação imediata; sessão expira em até 2h; 10 falhas bloqueiam temporariamente.
- Confirmar formulário público, publicação editorial, blog, navegação e painel administrativo sem regressões.
- Confirmar ausência das regras ativas nos arquivos publicados. O repositório é público: versões antigas continuam acessíveis no histórico Git. Não use o histórico como armazenamento de informações confidenciais.
- Revogação não apaga dados que o cliente já visualizou ou salvou.

## Estado e limitações

O Worker mantém convites, eventos, auditoria e precificação versionada em armazenamento privado, não no repositório. Logs de observability estão ativados no `wrangler.jsonc` (com query string redigida); confira os limites do plano Cloudflare. Não foram executados testes de produção ou de autenticação Firebase real por esta alteração; os testes automatizados cobrem cálculo, expiração, hash, código/sessão, rate limit, reemissão, status, versão de precificação, paginação/indicadores e purge com storage mockado.
