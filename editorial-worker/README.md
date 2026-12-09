# Publicação direta dos artigos — instalação única

O painel usa sua sessão Firebase Google + TOTP, com prazo absoluto de 24h. O Worker valida a assinatura e consulta a conta Firebase; a GitHub App gera tokens de instalação temporários no servidor. Não coloque chave privada, PAT ou token no navegador, no Firestore ou no Git.

## 1. GitHub App privada
- Crie em https://github.com/settings/apps/new (nome único, Homepage URL https://jhonathanribeiro.github.io, desmarque Webhook Active, sem callback).
- Repository permissions: Contents Read and write; Metadata Read-only (automático); demais permissões None. Only on this account.
- Na página da App anote o App ID, gere uma chave privada PEM e instale a App somente em JhonathanRibeiro/jhonathanribeiro.github.io. O Worker encontra a instalação automaticamente.
- Nunca anexe o PEM ao chat. Guarde-o fora do repositório.

## 2. Cloudflare Workers (plano Free)
No terminal com Node.js e Git, clone o repositório, entre em editorial-worker e rode npm install; depois npx wrangler login. Rode npm run deploy, anote a URL workers.dev. Configure:
```sh
npx wrangler secret put GITHUB_APP_ID
npx wrangler secret put GITHUB_APP_PRIVATE_KEY < /caminho/seguro/chave.pem
```
O primeiro comando pede o App ID. O segundo lê a chave sem exibi-la. Use shell Bash/Cloud Shell; não coloque a chave como argumento. Não envie o arquivo para a pasta Git. Se usar painel Cloudflare, adicione ambos como variáveis do tipo Secret em Settings.

## 3. Ativação no painel
Admin → Artigos → Configurar publicação direta. Cole a URL https://jr-editorial.<seu-subdominio>.workers.dev e teste/salve. A URL, não uma credencial, é persistida em privateContent/settings. Use somente seu Worker. O teste usa a sessão real e verifica o catálogo remoto sem publicar artigos.
Depois disso, salvar com status Publicado, publicar, despublicar e excluir executam um commit atômico. O GitHub Pages continua publicando a branch master; confirme o deploy. As mensagens distinguem commit de deploy. Rascunhos continuam locais no IndexedDB, exportáveis. Arquivos públicos anteriores permanecem no histórico Git. Limite por operação: 2 MiB de JSON, fotos e vídeos por URL. Sem alterações nas regras Firebase.
