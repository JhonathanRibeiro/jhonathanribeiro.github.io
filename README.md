# Portfólio profissional

Site estático com GitHub Pages. Não exige servidor dedicado.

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
