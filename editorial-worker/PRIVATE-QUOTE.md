# Simulador comercial privado

## Ativação (uma única vez)

O código na master não implanta automaticamente o Worker existente. A página do cliente falha de forma fechada até que a API esteja ativa e a precificação configurada.

1. No clone local atualizado, execute `cd editorial-worker && npm install && npm test && npm run check`.
2. Com a conta Cloudflare já autorizada, execute `npx wrangler login` e `npm run deploy`. O binding QUOTE_VAULT usa Durable Object com armazenamento SQLite. Preserve os secrets do contato e da publicação editorial já existentes. Verifique o ambiente e os limites do plano antes de implantar.
3. Na raiz do repositório, execute `node editorial-worker/export-private-pricing.mjs "$HOME/jr-pricing-private.json"` para recuperar as regras anteriores do histórico local. Nunca coloque esse JSON no Git, no diretório publicado ou em um link público.
4. Abra o painel administrativo, autentique com Google + TOTP, acesse Gestão → Convites de orçamento e importe o JSON em Precificação privada.
5. A solicitação inicial chega pelo formulário de contato existente. Após qualificar o cliente, informe nome, empresa e e-mail no painel e gere o convite. Copie e envie somente ao destinatário. O link usa token aleatório de 256 bits, cujo hash é armazenado no servidor, e expira em 48 horas. O e-mail deve coincidir com o cadastrado; isso não verifica posse da caixa postal nem impede que o destinatário compartilhe o convite. Não há envio automático.
6. As solicitações finais são registradas no painel. A versão privada oferece impressão/salvamento de PDF via navegador; não há disparo automático de e-mail na submissão privada.

## Aceite em produção

- Anônimo e convite inexistente: API recusa; nenhuma tabela comercial ou valor retornado.
- Conta não administrativa: endpoints de cadastro, listagem, revogação e precificação recusam.
- Admin Google + TOTP: cadastrar regras, criar convite, listar e revogar.
- Cliente: abrir link, informar e-mail correto, montar uma combinação de serviços, comparar estimativa com tabela anterior, imprimir, enviar.
- Verificar submissão única, histórico, expiração após 48h e revogação imediata nas chamadas posteriores.
- Confirmar formulário público, publicação editorial, blog, navegação e painel administrativo sem regressões.
- Confirmar ausência das regras ativas nos arquivos publicados. O repositório é público: versões antigas continuam acessíveis no histórico Git. Não use o histórico como armazenamento de informações confidenciais. A remoção das versões anteriores exigiria uma decisão separada sobre histórico, forks, caches e publicação; não garante que cópias antigas desapareçam.
- Revogação não apaga dados que o cliente já visualizou ou salvou.

## Estado e limitações

O Worker mantém convites e eventos em armazenamento privado, não no repositório. O admin lista até 250 registros e até 100 eventos recentes por convite. Não foram executados testes de produção ou de autenticação Firebase real por esta alteração. Os testes de código não substituem os testes de implantação.
