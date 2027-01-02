/**
 * F3 (A29, ★ R5b-d) · a page repairs itself once.
 * On a bad connection one of a page's script files can get lost. The page then stands there complete, and no button
 * does anything. These lines stand at the top of every page, as plain text inside it (not in a script file, which could
 * get lost itself). They notice a lost file of the first load, fetch it once more, and put it into the page where it
 * was missing. The page itself is NOT loaded again: nothing she sees moves, and nothing she did is lost.
 *
 * Why not simply load the page again (the first build did): on an iPhone a fresh load does not ask for the lost file
 * again (the browser remembers that it failed), so the page stayed dead; and a fresh load could pull somebody back who
 * was leaving a half-loaded page. Fetching the file afresh makes the browser forget the failure.
 *
 * While the file is fetched again, the page's own code is not told that it failed (it would put up "Something went
 * wrong" at once). If the second try fails too, it is told then, and everything is as it was before this repair.
 *
 * Never in a loop: each file is tried once more, and only once, per opening of a page; at most three files (when more
 * are lost the connection is gone, or she is leaving the page and the browser has stopped them).
 * Never when she has typed something: the page is left exactly as she has it (its forms work without scripts).
 * Never offline.
 * Not for a part that loads on a tap (webpack marks those files): "Something went wrong" looks after them
 * (src/components/aangan/ErrorScreen.tsx › isOldCopy).
 *
 * Its limit: the page's own script tags stand in the head, before these lines, and a browser runs these lines only when
 * the style sheets before them have arrived. A file that fails in that first instant is not noticed, and the page is
 * as it was before this repair existed. A file that fails later (a stalled or broken connection) is.
 *
 * Written small and old-fashioned on purpose: it runs before anything else, on every phone.
 */
export const REPAIR_INLINE = `(function(){var r={},c=0,t=0;addEventListener("input",function(){t=1},!0);addEventListener("error",function(e){var s=e.target,u=s&&s.src;if(t||!u||s.tagName!=="SCRIPT"||s.hasAttribute("data-webpack")||u.indexOf("/_next/static/")<0||navigator.onLine===!1||r[u]||c>2)return;r[u]=1;c++;e.stopImmediatePropagation();function f(){s.dispatchEvent(new Event("error"))}fetch(u,{cache:"reload"}).then(function(a){if(t||!a.ok)return f();var n=document.createElement("script");n.async=!0;n.nonce=s.nonce;n.src=u;n.onerror=f;s.parentNode.insertBefore(n,s)},f)},!0)})()`;
