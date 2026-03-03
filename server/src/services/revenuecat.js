const REVENUECAT_API_KEY = process.env.REVENUECAT_SECRET_API_KEY;
const ENTITLEMENT_ID = 'premium';

/**
 * RevenueCat REST API로 구독 상태 직접 검증
 * 웹훅 지연 문제 없이 즉시 확인 가능
 */
async function verifySubscription(rcUserId) {
  if (!REVENUECAT_API_KEY) {
    console.error('REVENUECAT_SECRET_API_KEY not set');
    return { verified: false, status: 'unknown' };
  }

  try {
    const res = await fetch(
      `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(rcUserId)}`,
      {
        headers: {
          'Authorization': `Bearer ${REVENUECAT_API_KEY}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!res.ok) {
      console.error('RevenueCat API error:', res.status, await res.text());
      return { verified: false, status: 'unknown' };
    }

    const data = await res.json();
    const entitlement = data.subscriber?.entitlements?.[ENTITLEMENT_ID];

    if (!entitlement) {
      return { verified: false, status: 'pending' };
    }

    const expiresDate = new Date(entitlement.expires_date);
    const isActive = expiresDate > new Date();

    return {
      verified: isActive,
      status: isActive ? 'active' : 'expired',
      expires_date: entitlement.expires_date,
      product_id: entitlement.product_identifier,
    };
  } catch (err) {
    console.error('RevenueCat verify error:', err);
    return { verified: false, status: 'unknown' };
  }
}

module.exports = { verifySubscription };
