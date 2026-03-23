import React, { createContext, useContext, useState, useEffect } from 'react';
import { Platform } from 'react-native';
import Purchases, { CustomerInfo, PurchasesPackage } from 'react-native-purchases';

const REVENUECAT_API_KEY = Platform.select({
  ios: 'appl_mPilHtPcusjKQImNbFyPyZJSzRg',
  android: 'goog_YxDBTcqZszLrHRdsQwifbDrQWoI',
})!;
const ENTITLEMENT_ID = 'premium';

interface PurchaseResult {
  success: boolean;
  appUserId?: string;
}

interface SubscriptionContextType {
  isSubscribed: boolean;
  isLoading: boolean;
  currentPackage: PurchasesPackage | null;
  purchase: () => Promise<PurchaseResult>;
  restore: () => Promise<boolean>;
}

const SubscriptionContext = createContext<SubscriptionContextType>({
  isSubscribed: false,
  isLoading: true,
  currentPackage: null,
  purchase: async () => ({ success: false }),
  restore: async () => false,
});

export const useSubscription = () => useContext(SubscriptionContext);

export const SubscriptionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [currentPackage, setCurrentPackage] = useState<PurchasesPackage | null>(null);

  useEffect(() => {
    initRevenueCat();
  }, []);

  const initRevenueCat = async () => {
    try {
      Purchases.configure({ apiKey: REVENUECAT_API_KEY });
      await checkSubscription();
      await loadOfferings();
    } catch (err) {
      console.error('RevenueCat init error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const checkSubscription = async () => {
    if (__DEV__) {
      setIsSubscribed(true);
      return;
    }
    try {
      const customerInfo: CustomerInfo = await Purchases.getCustomerInfo();
      const entitlement = customerInfo.entitlements.active[ENTITLEMENT_ID];
      setIsSubscribed(!!entitlement);
    } catch (err) {
      console.error('Check subscription error:', err);
    }
  };

  const loadOfferings = async () => {
    try {
      const offerings = await Purchases.getOfferings();
      if (offerings.current) {
        const monthly = offerings.current.availablePackages.find(
          (p) => p.packageType === 'MONTHLY'
        );
        setCurrentPackage(monthly || offerings.current.availablePackages[0] || null);
      }
    } catch (err) {
      console.error('Load offerings error:', err);
    }
  };

  const purchase = async (): Promise<PurchaseResult> => {
    if (!currentPackage) {
      throw new Error('NO_PACKAGE');
    }
    try {
      await Purchases.purchasePackage(currentPackage);
      setIsSubscribed(true);
      const appUserId = await Purchases.getAppUserID();
      return { success: true, appUserId };
    } catch (err: any) {
      if (err.userCancelled) {
        return { success: false };
      }
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          if (attempt > 0) {
            await new Promise(r => setTimeout(r, 1000));
          }
          const customerInfo = await Purchases.getCustomerInfo();
          if (customerInfo.entitlements.active[ENTITLEMENT_ID]) {
            setIsSubscribed(true);
            const appUserId = await Purchases.getAppUserID();
            return { success: true, appUserId };
          }
        } catch {}
      }
      return { success: false };
    }
  };

  const restore = async (): Promise<boolean> => {
    try {
      const customerInfo = await Purchases.restorePurchases();
      const entitlement = customerInfo.entitlements.active[ENTITLEMENT_ID];
      const subscribed = !!entitlement;
      setIsSubscribed(subscribed);
      return subscribed;
    } catch (err) {
      console.error('Restore error:', err);
      return false;
    }
  };

  return (
    <SubscriptionContext.Provider
      value={{ isSubscribed, isLoading, currentPackage, purchase, restore }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
};
