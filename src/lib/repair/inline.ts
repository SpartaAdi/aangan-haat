/**
 * F3 (A29, ★ R5b-d) · a page repairs itself once.
 * On a bad connection one of a page's script files can get lost. The page then stands there complete, and no button
 * does anything until it is loaded again. These lines stand at the top of every page, as plain text inside it (not in a
 * script file, which could get lost itself). They notice a lost file of the first load and load the page once more.
 *
 * Never in a loop: once per address in one visit (the mark is kept in the tab; if the tab can't keep it, nothing happens).
 * Never when she has done something: a tap, a key, a letter typed, a form sent. Her words stay, and a tap that is
 * already leaving the page is not swallowed (an iPhone stops the files still on their way when a page is left).
 * Never offline: a fresh load would show less, not more.
 * Not for a part that loads on a tap (webpack marks those files): "Something went wrong" looks after them
 * (src/components/aangan/ErrorScreen.tsx › isOldCopy).
 *
 * Written small and old-fashioned on purpose: it runs before anything else, on every phone.
 */
export const REPAIR_KEY = "aangan.repair.v1";
export const REPAIR_INLINE = `(function(){var d=0,k="${REPAIR_KEY}";function u(){d=1}["click","submit","input","keydown"].forEach(function(n){addEventListener(n,u,!0)});addEventListener("error",function(e){var s=e.target;if(d||!s||s.tagName!=="SCRIPT"||s.hasAttribute("data-webpack")||(s.src||"").indexOf("/_next/static/")<0||navigator.onLine===!1)return;d=1;try{if(sessionStorage.getItem(k)===location.pathname)return;sessionStorage.setItem(k,location.pathname);location.reload()}catch(x){}},!0)})()`;
