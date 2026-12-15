/* Shared public/Worker estimator. Hours are editable reference assumptions, not contractual prices. */
(function(g){
const products={
 site:{label:"Site simples",base:20,description:"Site responsivo de até 3 seções, contato e publicação.",type:"web",options:{page:["Página adicional",5,15],blog:["Blog editável",18,1],seo:["SEO e métricas adicionais",6,1],form:["Formulário integrado",5,1],language:["Idioma adicional",8,3]}},
 cinematic:{label:"Site cinematográfico",base:55,description:"Site responsivo com identidade visual, transições e uma experiência animada.",type:"web",options:{scene:["Cena 3D interativa adicional",20,5],page:["Página adicional",8,15],blog:["Blog editável",18,1],form:["Formulário integrado",5,1],language:["Idioma adicional",8,3]}},
 data:{label:"Análise de dados e dashboards",base:20,description:"Uma fonte de dados, tratamento inicial e um painel com indicadores.",type:"automation",options:{source:["Fonte de dados adicional",10,10],panel:["Dashboard adicional",12,15],refresh:["Atualização automática",12,1],export:["Exportação PDF/Excel",8,1],access:["Acesso por usuário",16,1]}},
 stock:{label:"Sistema de controle de estoque",base:80,description:"Produtos, entradas, saídas, saldo, login e relatórios básicos.",type:"web",options:{warehouse:["Local de estoque adicional",10,10],barcode:["Leitor de código de barras",12,1],alert:["Alertas de estoque mínimo",8,1],purchase:["Compras e fornecedores",22,1],audit:["Histórico e auditoria",12,1],integration:["Integração com ERP",24,5]}},
 crm:{label:"CRM e gestão comercial",base:90,description:"Clientes, contatos, oportunidades, funil e login.",type:"web",options:{team:["Gestão de equipes e permissões",16,1],task:["Agenda e tarefas",12,1],proposal:["Propostas comerciais em PDF",16,1],reports:["Painel comercial",12,1],whatsapp:["Integração WhatsApp",24,1],import:["Importação de carteira",10,1]}},
 whatsapp:{label:"Atendimento WhatsApp com IA",base:45,description:"Um fluxo de atendimento, integração oficial e respostas a partir de conteúdo fornecido.",type:"ai",options:{knowledge:["Base de conhecimento pesquisável",16,1],human:["Transferência para atendente",12,1],booking:["Agendamentos",14,1],crm:["Integração com CRM",20,1],flow:["Fluxo adicional",10,10],dashboard:["Painel de atendimentos",18,1]}},
 app:{label:"Aplicativo Android / iOS",base:80,description:"App multiplataforma simples com até 4 telas e navegação.",type:"mobile",options:{screen:["Tela adicional",8,20],auth:["Login e cadastro",16,1],backend:["Dados e API em nuvem",32,1],push:["Notificações push",10,1],payment:["Pagamentos",24,1],map:["Mapas e localização",18,1],offline:["Uso offline e sincronização",24,1],admin:["Painel web administrativo",30,1],stores:["Preparação para lojas",10,1]}},
 automation:{label:"Automação de processos",base:16,description:"Um fluxo automatizado com entrada, processamento e saída.",type:"automation",options:{flow:["Fluxo adicional",12,15],integration:["Integração adicional",12,10],document:["Geração de documentos",10,1],schedule:["Agendamento e alertas",6,1],dashboard:["Painel de acompanhamento",16,1]}},
 custom:{label:"Outro sistema sob medida",base:40,description:"Base funcional inicial para uma ideia ainda não catalogada.",type:"web",options:{module:["Módulo funcional adicional",24,15],login:["Login e permissões",16,1],integration:["Integração externa",20,10],reports:["Relatórios e dashboards",16,1],ai:["Recursos de IA",32,1],mobile:["Aplicativo adicional",80,1]}},
 consulting:{label:"Consultoria e arquitetura",base:1,description:"Diagnóstico, orientação técnica ou revisão de arquitetura. Por hora.",type:"consulting",options:{}}
};
const rates={development:60,consulting:130},version="2026-12-catalog-v1";
function estimate(selection,start){
 if(!Array.isArray(selection)||!selection.length||selection.length>Object.keys(products).length)throw Error("Selecione pelo menos um serviço.");
 const seen=new Set(),rows=[],titles=[];let dev=0,consult=0;
 function add(label,hours,rate){if(!Number.isInteger(hours)||hours<1||hours>20000)throw Error("Horas inválidas.");rows.push({label,low:hours,high:hours,rate,total:hours*rate});if(rate===rates.consulting)consult+=hours;else dev+=hours;}
 for(const item of selection){if(!item||!Object.hasOwn(products,item.id)||seen.has(item.id))throw Error("Serviço inválido.");seen.add(item.id);const p=products[item.id];titles.push(p.label);
 const opts=item.options||{};if(typeof opts!=="object"||Array.isArray(opts))throw Error("Opções inválidas.");
 if(item.id==="consulting"){if(!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>100||Object.keys(opts).length)throw Error("Horas de consultoria inválidas.");add(p.label,item.quantity,rates.consulting);continue;}
 if(item.quantity!==1)throw Error("Quantidade inválida.");add(p.label,p.base,rates.development);
 for(const [key,n] of Object.entries(opts)){if(!Object.hasOwn(p.options,key)||!Number.isInteger(n)||n<1||n>p.options[key][2])throw Error("Opção inválida.");const [name,h]=p.options[key];add(p.label+" — "+name+(n>1?" × "+n:""),h*n,rates.development);}
 }
 if(rows.length>24)throw Error("Até 24 itens por proposta. Divida escopos maiores em duas solicitações.");
 const hours=dev+consult;if(hours>20000)throw Error("Escopo excede o limite.");const price=dev*rates.development+consult*rates.consulting,workdays=Math.ceil(hours/3),calendar=g.JRQuote.calendar(start,workdays);
 return {title:titles.join(" + "),type:products[selection[0].id].type,low:hours,high:hours,priceLow:price,priceHigh:price,rows,workdays,rate:dev&&consult?null:dev?rates.development:rates.consulting,dev,consult,...calendar};
}
g.JRCatalog={products,rates,version,estimate};})(globalThis);
