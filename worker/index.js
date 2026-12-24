import { handleApi } from "./inquiries.js";

const canonicalOrigin = "https://www.selluplabs.com";
const productionHosts = new Set([
  "selluplabs.com",
  "www.selluplabs.com",
  "selluplabs-homepage.selluplabs.workers.dev",
]);

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    // Local development and deployment previews remain usable.
    if (productionHosts.has(url.hostname) && url.origin !== canonicalOrigin) {
      return Response.redirect(canonicalOrigin + url.pathname + url.search, 308);
    }
    if (url.pathname.startsWith("/api/")) 
      return handleApi(request, env, Date.now(), (work) => ctx.waitUntil(work));
    // The inquiry inbox: never cached, never indexed.
    if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) {
      const page = await env.ASSETS.fetch(request);
      const headers = new Headers(page.headers);
      headers.set("x-robots-tag", "noindex, nofollow");
      headers.set("cache-control", "no-store");
      headers.set("referrer-policy", "no-referrer");
      return new Response(page.body, { status: page.status, headers });
    }
    const response = await env.ASSETS.fetch(request);
    if (
      url.pathname !== "/" ||
      url.searchParams.get("lang") !== "en" ||
      !response.headers.get("content-type")?.includes("text/html")
    ) return response;

    const title = "selluplabs | aiadcast One-page and Carousel Ads";
    const description = "Create one-page and carousel ads from product and service photos with aiadcast by Sellup Labs. Browse real examples, explore each campaign and start your own ad.";
    const attribute = (name, value) => ({
      element(element) { element.setAttribute(name, value); },
    });
    return new HTMLRewriter()
      .on("html", attribute("lang", "en"))
      .on("title", { element(element) { element.setInnerContent(title); } })
      .on('link[rel="canonical"]', attribute("href", canonicalOrigin + "/?lang=en"))
      .on('meta[property="og:url"]', attribute("content", canonicalOrigin + "/?lang=en"))
      .on('meta[property="og:title"]', attribute("content", title))
      .on('meta[name="description"]', attribute("content", description))
      .on('meta[property="og:description"]', attribute("content", description))
      .on('meta[property="og:locale"]', attribute("content", "en_US"))
      .on('meta[property="og:locale:alternate"]', attribute("content", "ko_KR"))
      .on('meta[property="og:image:alt"]', attribute("content", "Create ad images with aiadcast, featuring a running shoe carousel"))
      .transform(response);
  },
};
