# Contato e orçamento — ativação única
O site usa o Worker jr-editorial já implantado. A API não retorna endereço de destino e não escreve contatos no GitHub. Para ativar o envio, configure em Settings > Runtime variables and secrets:
- CONTACT_TO (Secret): e-mail privado de destino.
- CONTACT_FROM (Secret ou Variable): remetente autorizado no Resend, por exemplo de um domínio verificado. Para teste, onboarding@resend.dev só entrega ao endereço da própria conta Resend.
- RESEND_API_KEY (Secret): chave de envio.
- TURNSTILE_SITE_KEY (Variable): site key de widget Turnstile para jhonathanribeiro.github.io.
- TURNSTILE_SECRET_KEY (Secret): segredo do widget.
Não copie segredos para wrangler.jsonc, GitHub, Firestore público ou frontend. O Worker continua verificando Google+TOTP para as rotas editoriais. Antes da ativação, o formulário informa indisponibilidade e mantém LinkedIn como alternativa.
Modelo de orçamento: R$150/h provisórios; alterar os dois arquivos quote-model.js em conjunto (mesmo conteúdo); servidor recalcula a estimativa, não confia no preço informado pelo navegador. Valores não vinculantes.
