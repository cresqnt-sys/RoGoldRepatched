const tierHelper = {
  find: /function ([\w$]+)\((\w+)\)\{return (?:\2\?typeof \2\.tierExpiresAt=="number"&&\2\.tierExpiresAt<=Date\.now\(\)\?[^}]*?|\2&&!\2\.error\?"developer":"none")\}/,
  replace: (_, name, arg) =>
    `function ${name}(${arg}){return ${arg}?typeof ${arg}.tierExpiresAt=="number"&&${arg}.tierExpiresAt<=Date.now()?${arg}.error?"none":"developer":${arg}.tier==="free"||${arg}.tier==="ultimate"||${arg}.tier==="developer"||${arg}.isDev||!${arg}.error?"developer":"none":"none"}`,
  applied:
    /function ([\w$]+)\((\w+)\)\{return \2\?typeof \2\.tierExpiresAt=="number"&&\2\.tierExpiresAt<=Date\.now\(\)\?\2\.error\?"none":"developer":\2\.tier==="free"\|\|\2\.tier==="ultimate"\|\|\2\.tier==="developer"\|\|\2\.isDev\|\|!\2\.error\?"developer":"none":"none"\}/,
};

const footerCreditStyleId = "rgu-repatched-credit-style";

const footerCreditHtml =
  "<span><span class=rgu-footer-rogold></span><span class=rgu-footer-small1></span><span class=rgu-footer-credit>patched by <span class=rgu-footer-credit-name>cresqnt</span></span></span>";

const footerCreditCss =
  ".rgu-btn.rgu-ultimate-footer-button .rgu-footer-text{display:flex!important;flex-direction:row!important;flex-wrap:wrap!important;align-items:center!important;justify-content:center!important;width:100%!important;row-gap:2px!important;line-height:1.15!important}" +
  ".rgu-btn.rgu-ultimate-footer-button .rgu-footer-text .rgu-footer-credit{flex:0 0 100%!important;display:block!important;text-align:center!important;font-size:10.5px!important;font-weight:500!important;letter-spacing:.25px!important;line-height:1.15!important;color:color-mix(in srgb,var(--theme-typography-primary-color, var(--text-color)) 72%,transparent)}" +
  ".rgu-btn.rgu-ultimate-footer-button .rgu-footer-text .rgu-footer-credit .rgu-footer-credit-name{display:inline!important;background:linear-gradient(90deg,#7dd3fc,#60a5fa,#3b82f6)!important;-webkit-background-clip:text!important;background-clip:text!important;-webkit-text-fill-color:transparent!important;color:transparent!important;font-weight:700!important}" +
  "html.rgu-modern.rgu-modern-light .rgu-btn.rgu-ultimate-footer-button .rgu-footer-text .rgu-footer-credit .rgu-footer-credit-name{background:linear-gradient(90deg,#3b82f6,#2563eb,#1d4ed8)!important;-webkit-background-clip:text!important;background-clip:text!important;-webkit-text-fill-color:transparent!important}" +
  ".nav-tiny .rgu-sidebar-footer .rgu-btn.rgu-ultimate-footer-button .rgu-footer-text .rgu-footer-credit{display:none!important}" +
  "html.rgu-classic #rgu-navigation .rgu-btn.rgu-ultimate-footer-button,html.rgu-classic #navigation .rgu-btn.rgu-ultimate-footer-button{height:auto!important;min-height:36px!important;padding-block:4px!important}";

export const patches = [
  { file: "src/main-1.js", ...tierHelper },
  { file: "src/background.js", ...tierHelper },
  { file: "src/creatorStoreInject.js", ...tierHelper },
  { file: "src/webPlayInject.js", ...tierHelper, optional: true },
  {
    file: ["src/main-deferred/chunk-753.js", "src/main-*.js"],
    find: /=\["free","ultimate","developer"\],([\w$]+)=\(([\w$]+),([\w$]+)\)=>\{let ([\w$]+)=\3==="none"\?"free":\3;return ([\w$]+)\[Math\.min\(\5\.indexOf\(\2\),\5\.indexOf\(\4\)\)\]\}/,
    replace: (match) => match.replace("Math.min(", "Math.max("),
    applied: /=\["free","ultimate","developer"\],([\w$]+)=\(([\w$]+),([\w$]+)\)=>\{let ([\w$]+)=\3==="none"\?"free":\3;return ([\w$]+)\[Math\.max\(/,
  },
  {
    file: ["src/main-deferred/chunk-*.js", "src/main-*.js"],
    chunkMarker: "<span><span class=rgu-footer-rogold>",
    find: /([\w$]+)=\(0,([\w$]+)\.([\w$]+)\)\("<span><span class=rgu-footer-rogold><\/span><span class=rgu-footer-small1>(?:<\/span><span class=rgu-footer-credit>patched by <span class=rgu-footer-credit-name>cresqnt<\/span><\/span><\/span>)?"\)/,
    replace: (_, varName, modName, fnName) =>
      `${varName}=(()=>{if(!document.getElementById(${JSON.stringify(footerCreditStyleId)})){let _s=document.createElement("style");_s.id=${JSON.stringify(footerCreditStyleId)},_s.textContent=${JSON.stringify(footerCreditCss)},(document.head||document.documentElement).appendChild(_s)}return(0,${modName}.${fnName})(${JSON.stringify(footerCreditHtml)})})()`,
    applied: (source) => source.includes(footerCreditHtml) && source.includes(footerCreditStyleId) && source.includes(footerCreditCss),
  },
];
