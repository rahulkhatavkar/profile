const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "cache-control": "no-store",
      "content-type": "application/json; charset=utf-8"
    }
  });

const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

async function submitAccessRequest(request, env) {
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  if (!env.RESEND_API_KEY || !env.NOTIFICATION_EMAIL) {
    return jsonResponse({ error: "Request notifications are not configured yet." }, 503);
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 5000) {
    return jsonResponse({ error: "Request is too large." }, 413);
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid request." }, 400);
  }

  if (typeof payload.website === "string" && payload.website.trim()) {
    return jsonResponse({ ok: true });
  }

  const name = typeof payload.name === "string" ? payload.name.trim() : "";
  const email = typeof payload.email === "string" ? payload.email.trim() : "";
  const message = typeof payload.message === "string" ? payload.message.trim() : "";

  if (!name || name.length > 100 || !isEmail(email) || email.length > 254 || message.length > 1000) {
    return jsonResponse({ error: "Enter a valid name and email address." }, 400);
  }

  const requesterIp = request.headers.get("cf-connecting-ip") || "unknown";
  const requestLimit = await env.REQUEST_LIMITER.limit({ key: `request:${requesterIp}` });
  if (!requestLimit.success) {
    return jsonResponse({ error: "Too many requests. Please try again later." }, 429);
  }

  const emailResponse = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${env.RESEND_API_KEY}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      from: "Profile access request <onboarding@resend.dev>",
      to: [env.NOTIFICATION_EMAIL],
      subject: "Profile contact access request",
      text: [
        `Name: ${name}`,
        `Email: ${email}`,
        "",
        "Message:",
        message || "No message provided."
      ].join("\n")
    })
  });

  if (!emailResponse.ok) {
    return jsonResponse({ error: "Could not send your request. Please try again later." }, 502);
  }

  return jsonResponse({ ok: true });
}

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

    if (pathname === "/api/access-requests") {
      return submitAccessRequest(request, env);
    }

    if (pathname === "/api/private-contact") {
      return getPrivateContact(request, env);
    }

    if (pathname.startsWith("/api/")) {
      return jsonResponse({ error: "Not found." }, 404);
    }

    return env.ASSETS.fetch(request);
  }
};