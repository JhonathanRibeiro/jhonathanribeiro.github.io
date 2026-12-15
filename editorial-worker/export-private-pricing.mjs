// Execute locally from the repository root. Output is private: NEVER commit it.
import {execFileSync} from "node:child_process";
import {runInNewContext} from "node:vm";
import {writeFileSync} from "node:fs";
import {resolve} from "node:path";
const target=process.argv[2];if(!target)throw Error("Informe um caminho fora do repositório.");
const root=resolve(execFileSync("git",["rev-parse","--show-toplevel"],{encoding:"utf8"}).trim()),out=resolve(target);if(out===root||out.startsWith(root+"/")||out.startsWith(root+"\\"))throw Error("O JSON deve ficar fora do repositório.");
const context={};runInNewContext(execFileSync("git",["show","6362755df98750052644ef65df5cca97a1b1ddd1:js/quote-catalog.js"],{encoding:"utf8"}),context,{timeout:1000});const {products,rates,minimums}=context.JRCatalog;writeFileSync(out,JSON.stringify({products,rates,minimums},null,2),{flag:"wx",mode:0o600});console.log("Arquivo privado criado. Importe no painel Convites de orçamento.");