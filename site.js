/** The address of this page for friends. Inside the iPhone app the page lives in the app, so the site's address stands in for it. */
export const publicUrl = () => (window.zapSite ? new URL(location.pathname.slice(1).replace(/index\.html$/, "") + location.hash, window.zapSite).href : location.href);
