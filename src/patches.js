const tierHelper = {
  find: /function ([\w$]+)\((\w+)\)\{return (?:\2\?typeof \2\.tierExpiresAt=="number"&&\2\.tierExpiresAt<=Date\.now\(\)\?[^}]*?|\2&&!\2\.error\?"developer":"none")\}/,
  replace: (_, name, arg) =>
    `function ${name}(${arg}){return ${arg}?typeof ${arg}.tierExpiresAt=="number"&&${arg}.tierExpiresAt<=Date.now()?${arg}.error?"none":"developer":${arg}.tier==="free"||${arg}.tier==="ultimate"||${arg}.tier==="developer"||${arg}.isDev||!${arg}.error?"developer":"none":"none"}`,
  applied:
    /function ([\w$]+)\((\w+)\)\{return \2\?typeof \2\.tierExpiresAt=="number"&&\2\.tierExpiresAt<=Date\.now\(\)\?\2\.error\?"none":"developer":\2\.tier==="free"\|\|\2\.tier==="ultimate"\|\|\2\.tier==="developer"\|\|\2\.isDev\|\|!\2\.error\?"developer":"none":"none"\}/,
};

export const patches = [
  { file: "src/main-1.js", ...tierHelper },
  { file: "src/background.js", ...tierHelper },
  { file: "src/creatorStoreInject.js", ...tierHelper },
  { file: "src/webPlayInject.js", ...tierHelper },
  {
    file: "src/main-deferred/chunk-753.js",
    find: /=\["free","ultimate","developer"\],([\w$]+)=\(([\w$]+),([\w$]+)\)=>\{let ([\w$]+)=\3==="none"\?"free":\3;return ([\w$]+)\[Math\.min\(\5\.indexOf\(\2\),\5\.indexOf\(\4\)\)\]\}/,
    replace: (match) => match.replace("Math.min(", "Math.max("),
    applied: /=\["free","ultimate","developer"\],([\w$]+)=\(([\w$]+),([\w$]+)\)=>\{let ([\w$]+)=\3==="none"\?"free":\3;return ([\w$]+)\[Math\.max\(/,
  },
];
