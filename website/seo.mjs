// Build-time metadata only; this module is not a browser/runtime dependency.
const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const logo = 'https://nextera.one/nextera-logo-0b75dbfb164e.png';
export function seoHead({siteName, title, description, url}) {
  const pageURL = new URL(url);
  if (pageURL.protocol !== 'https:') throw new Error('SEO metadata requires a canonical HTTPS URL');
  if (pageURL.pathname === '/404.html') return '<meta name="robots" content="noindex,follow">';
  const siteURL = new URL('/', pageURL).href;
  const data = {'@context':'https://schema.org','@graph':[
    {'@type':'WebSite','@id':siteURL+'#website',url:siteURL,name:siteName,
      publisher:{'@type':'Organization',name:'Nextera',url:'https://nextera.one/',logo:{'@type':'ImageObject',url:logo,caption:'Nextera logo'}}},
    {'@type':'WebPage','@id':url+'#webpage',url,name:title,description,inLanguage:'en',isPartOf:{'@id':siteURL+'#website'}}
  ]};
  return `<meta property="og:type" content="website"><meta property="og:site_name" content="${escape(siteName)}"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}"><meta property="og:url" content="${escape(url)}"><meta property="og:image" content="${logo}"><meta property="og:image:alt" content="Nextera logo"><meta property="og:image:width" content="512"><meta property="og:image:height" content="512"><meta name="twitter:card" content="summary"><meta name="twitter:title" content="${escape(title)}"><meta name="twitter:description" content="${escape(description)}"><meta name="twitter:image" content="${logo}"><meta name="twitter:image:alt" content="Nextera logo"><script type="application/ld+json">${JSON.stringify(data).replaceAll('<','\\u003c')}</script>`;
}
