const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "cache-control": "no-store",
      "content-type": "application/json; charset=utf-8"
    }
  });

async function getPrivateContact(request, env) {
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  if (!env.CONTACT_ACCESS_CODE || env.CONTACT_ACCESS_CODE.length < 24 || !env.PRIVATE_CONTACT_EMAIL || !env.PRIVATE_CONTACT_PHONE) {
    return jsonResponse({ error: "Private contact access is not configured yet." }, 503);
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid request." }, 400);
  }

  const requesterIp = request.headers.get("cf-connecting-ip") || "unknown";
  const requestLimit = await env.REQUEST_LIMITER.limit({ key: `contact:${requesterIp}` });
  if (!requestLimit.success) {
    return jsonResponse({ error: "Too many attempts. Please try again later." }, 429);
  }

  if (typeof payload.code !== "string" || payload.code !== env.CONTACT_ACCESS_CODE) {
    return jsonResponse({ error: "That access code is not valid." }, 401);
  }

  return jsonResponse({
    email: env.PRIVATE_CONTACT_EMAIL,
    phone: env.PRIVATE_CONTACT_PHONE
  });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (pathname === "/api/private-contact") {
      return getPrivateContact(request, env);
    }

    if (pathname.startsWith("/api/")) {
      return jsonResponse({ error: "Not found." }, 404);
    }

    return env.ASSETS.fetch(request);
  }
};