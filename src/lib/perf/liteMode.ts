/**
 * "Lite mode" for weak phones and slow connections. Runs as an inline
 * script in <head>, before the first paint, and marks `<html data-lite>`
 * when the visitor's device or network is likely to stutter on the site's
 * heavier effects (live glass blur, slow photo zooms). globals.css then
 * switches those effects off; nothing else about the page changes.
 *
 * Triggers: ≤ 4 GB RAM or ≤ 4 CPU cores (Chrome/Android report these),
 * Data Saver turned on, a 2G/3G connection, or "reduce motion" in the
 * phone's settings. Adding `?lite=1` / `?lite=0` to any address forces it
 * on/off for that browser (handy for testing on a real phone).
 */
export const LITE_MODE_SCRIPT = `(function(){try{
var d=document.documentElement,q=location.search.match(/[?&]lite=([01])/);
if(q){localStorage.setItem("sbp-lite",q[1]);}
var f=localStorage.getItem("sbp-lite");
var n=navigator,c=n.connection||{},m=n.deviceMemory,h=n.hardwareConcurrency;
var weak=(m!==undefined&&m<=4)||(h!==undefined&&h<=4)||c.saveData===true||/^(slow-2g|2g|3g)$/.test(c.effectiveType||"")||matchMedia("(prefers-reduced-motion: reduce)").matches;
if(f==="1"||(f!=="0"&&weak)){d.setAttribute("data-lite","");}
}catch(e){}})();`;

export function isLiteMode(): boolean {
  return typeof document !== "undefined" && document.documentElement.hasAttribute("data-lite");
}
