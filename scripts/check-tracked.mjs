import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
const blocked = /(^|\/)(\.env($|\.)|\.npmrc$|\.netrc$|id_rsa$|id_ed25519$|preview-.*\.png$|.*(?:keypair|credentials|service-account).*\.json$)|\.(pem|p12|pfx|key|dump|xlsx|exe)$/i;
const paths = git("ls-files","-z").split("\0").filter(Boolean);
if(paths.some(p=>blocked.test(p) && p!==".env.example"))
  throw Error("Private or generated file tracked. Inspect the index locally.");
if(readFileSync(".env.example","utf8").split(/\r?\n/).some(line=>line.trim()&&!/^[A-Z0-9_]+=$/.test(line)))
  throw Error("Use blank values only in the environment template.");
// Inspect staged text privately. Never print matched material.
const patterns = ["-----BEGIN ([A-Z0-9 ]+ )?PRIVATE KEY-----","(gh[pousr]_|github_pat_|gsk_|AIza)[a-zA-Z0-9_-]{25,}","(postgres(ql)?|https?)://[^/[:space:]]+:[^/@[:space:]]+@"];
for(const pattern of patterns){
  try{git("grep","--cached","-q","-I","-E","-e",pattern,"--",".");}
  catch(e){if(e.status===1)continue;throw e;}
  throw Error("Potential credential detected in tracked text. Review privately.");
}
console.log("Tracked file checks passed");
