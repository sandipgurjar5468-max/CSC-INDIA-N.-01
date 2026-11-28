
exports.handler = async function (event) {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json"
  };

  if (event.httpMethod === "OPTIONS") {
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ ok: true })
    };
  }

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ message: "Method not allowed" })
    };
  }

  let payload = {};

  try {
    payload = JSON.parse(event.body || "{}");
  } catch {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ message: "Invalid JSON body" })
    };
  }

  const action = String(payload.action || "").trim();

  const userToken = (
    process.env.DITASOL_USER_TOKEN ||
    process.env.DITASOL_TOKEN ||
    ""
  ).trim();

  if (!userToken) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        message: "DITASOL_USER_TOKEN environment variable Netlify mein set nahi hai."
      })
    };
  }

  function normalizePaymentUrl(obj) {
    if (!obj || typeof obj !== "object") return "";

    return (
      obj.payment_url ||
      obj.paymentUrl ||
      obj.payment_link ||
      obj.paymentLink ||
      obj.result?.payment_url ||
      obj.result?.paymentUrl ||
      obj.result?.payment_link ||
      obj.result?.paymentLink ||
      obj.result?.url ||
      obj.data?.payment_url ||
      obj.data?.paymentUrl ||
      obj.data?.payment_link ||
      obj.data?.url ||
      obj.url ||
      obj.link ||
      ""
    );
  }

  try {
    if (action === "create-order") {
      const params = new URLSearchParams({
        customer_mobile: String(payload.customer_mobile || ""),
        customer_name: String(payload.customer_name || ""),
        user_token: userToken,
        amount: String(payload.amount || ""),
        order_id: String(payload.order_id || ""),
        redirect_url: String(payload.redirect_url || "")
      });

      const resp = await fetch(
        "https://pay.ditasol.com/api/create-order",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            "Accept": "application/json"
          },
          body: params.toString()
        }
      );

      const rawText = await resp.text();

      let data = {};

      try {
        data = JSON.parse(rawText);
      } catch {
        data = {
          status: false,
          message: `Ditasol API response (HTTP ${resp.status}): ${rawText.slice(0, 180)}`
        };
      }

      const foundUrl = normalizePaymentUrl(data);

      if (foundUrl && !data.payment_url) {
        data.payment_url = foundUrl;
      }

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify(data)
      };
    }

    if (action === "check-order-status") {
      const params = new URLSearchParams({
        user_token: userToken,
        order_id: String(payload.order_id || "")
      });

      const resp = await fetch(
        "https://pay.ditasol.com/api/check-order-status",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            "Accept": "application/json"
          },
          body: params.toString()
        }
      );

      const rawText = await resp.text();

      let data = {};

      try {
        data = JSON.parse(rawText);
      } catch {
        data = {
          status: false,
          message: `Ditasol Status API response (HTTP ${resp.status}): ${rawText.slice(0, 180)}`
        };
      }

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify(data)
      };
    }

    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({
        message: "Unsupported action"
      })
    };

  } catch (err) {
    return {
      statusCode: 502,
      headers,
      body: JSON.stringify({
        message: err.message || "Gateway error"
      })
    };
  }
};
