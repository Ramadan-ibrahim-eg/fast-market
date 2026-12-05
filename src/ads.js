// Ad units (Adsterra). Two fixed banner sizes: 320x50 for phones, 468x60 for desktops.
// The size is chosen once while the page is parsed, so a page view loads a single unit
// and the slot keeps a fixed height (no layout shift).
//
// The unit keys are configuration, not code: the worker passes them in from the
// AD_MOBILE_KEY and AD_DESKTOP_KEY variables. With no keys set, no slot is rendered.
// Paid shops never render this: shop.js only calls adSlot() when the shop is not paid.
const AD_HOST = 'https://bauval.org/22/';

export function adSlot(mobileKey, desktopKey) {
  if (!mobileKey || !desktopKey) return '';
  const js = "(function(){var m=matchMedia('(max-width:700px)').matches;"
    + "var k=m?" + JSON.stringify(mobileKey) + ":" + JSON.stringify(desktopKey) + ";"
    + "var w=m?320:468,h=m?50:60;"
    + "atOptions={key:k,format:'iframe',height:h,width:w,params:{}};"
    + "document.write('<scr'+'ipt data-cfasync=\"false\" src=\"" + AD_HOST + "'+k+'\"><\\/scr'+'ipt>');})();";
  return '<div class="adbox"><script>' + js + '</script></div>';
}
