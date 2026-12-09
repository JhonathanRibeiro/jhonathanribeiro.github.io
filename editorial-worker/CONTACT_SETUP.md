# Ativação única de contato e orçamento

A API do Worker não expõe o destinatário e não escreve os contatos no repositório. Enquanto não configurado, o site informa a indisponibilidade e mantém o LinkedIn como alternativa.

## Recomendado: Google Apps Script (sem comprar domínio)
1. Acesse https://script.google.com/ com a conta Google pessoal associada ao portfólio.
2. Crie um projeto; copie o código de google-mail-relay.gs. Em Configurações do projeto > Propriedades do script, adicione CONTACT_TO (seu e-mail privado) e CONTACT_SCRIPT_SECRET (segredo aleatório de pelo menos 32 caracteres).
3. Implante como aplicativo da Web, execute como você, permita acesso a qualquer pessoa (o script só envia quando recebe o segredo). Autorize o MailApp e copie a URL /exec.
4. No Worker jr-editorial, Settings > Runtime variables and secrets, crie CONTACT_SCRIPT_URL e CONTACT_SCRIPT_SECRET (ambos Secret). Use o mesmo segredo.
5. Em Cloudflare Turnstile, crie um widget para jhonathanribeiro.github.io e adicione TURNSTILE_SITE_KEY (Variable) e TURNSTILE_SECRET_KEY (Secret) ao Worker.
6. Teste o contato e uma proposta reais; o visitante não vê o endereço de destino nem as chaves. A entrega está sujeita à cota do MailApp.

## Alternativa: Resend
Em vez dos dois CONTACT_SCRIPT, configure CONTACT_TO, CONTACT_FROM, RESEND_API_KEY e os dois TURNSTILE. Use um remetente autorizado; onboarding@resend.dev é limitado a testes para o endereço da conta Resend.
Nunca salve credenciais no GitHub, no frontend ou em Firestore público. O Worker mantém a validação Firebase Google+TOTP para /catalog e /publish. O endpoint /contact é público e exige Turnstile validado no servidor.
Modelo de estimativa: R$150/h provisórios; alterar os dois quote-model.js juntos. Servidor recalcula esforço e preço. Estimativas não vinculantes.
