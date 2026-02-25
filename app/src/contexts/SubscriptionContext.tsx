import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Platform } from 'react-native';
import Purchases, { CustomerInfo, PurchasesPackage } from 'react-native-purchases';

const REVENUECAT_API_KEY = Platform.select({
  ios: 'test_jSfpAOgttjGAUcUvDVunNvcAhuA',
  android: 'test_jSfpAOgttjGAUcUvDVunNvcAhuA',
}) as string;

const ENTITLEMENT_ID = 'premium';

interface SubscriptionContextType {
  isSubscribed: boolean;
  isLoading: boolean;
  currentPackage: PurchasesPackage | null;
  packages: PurchasesPackage[];
  purchase: () => Promise<boolean>;
  restore: () => Promise<boolean>;
  refresh: () => Promise<void>;
}

const SubscriptionContext = createContext<SubscriptionContextType>({
  isSubscribed: false,
  isLoading: true,
  currentPackage: null,
  packages: [],
  purchase: async () => false,
  restore: async () => false,
  refresh: async () => {},
});

export const useSubscription = () => useContext(SubscriptionContext);

export const SubscriptionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isSubscribed, setIsSubscribed] = useState(__DEV__ ? true : false);
  const [isLoading, setIsLoading] = useState(true);
  const [packages, setPackages] = useState<PurchasesPackage[]>([]);
  const [currentPackage, setCurrentPackage] = useState<PurchasesPackage | null>(null);

  useEffect(() => {
    initRevenueCat();
  }, []);

  const initRevenueCat = async () => {
    if (__DEV__) {
      setIsSubscribed(true);
      setIsLoading(false);
      return;
    }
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

  const checkSubscription = useCallback(async () => {
    try {
      const customerInfo: CustomerInfo = await Purchases.getCustomerInfo();
      const entitlement = customerInfo.entitlements.active[ENTITLEMENT_ID];
      setIsSubscribed(!!entitlement);
    } catch (err) {
      console.error('Check subscription error:', err);
    }
  }, []);

  const loadOfferings = async () => {
    try {
      const offerings = await Purchases.getOfferings();
      if (offerings.current) {
        setPackages(offerings.current.availablePackages);
        // 월간 구독 패키지 찾기
        const monthly = offerings.current.availablePackages.find(
          (p) => p.packageType === 'MONTHLY'
        );
        setCurrentPackage(monthly || offerings.current.availablePackages[0] || null);
      }
    } catch (err) {
      console.error('Load offerings error:', err);
    }
  };

  const purchase = async (): Promise<boolean> => {
    if (!currentPackage) return false;
    try {
      const { customerInfo } = await Purchases.purchasePackage(currentPackage);
      const entitlement = customerInfo.entitlements.active[ENTITLEMENT_ID];
      const subscribed = !!entitlement;
      setIsSubscribed(subscribed);
      return subscribed;
    } catch (err: any) {
      if (!err.userCancelled) {
        console.error('Purchase error:', err);
      }
      return false;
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

  const refresh = useCallback(async () => {
    await checkSubscription();
  }, [checkSubscription]);

  return (
    <SubscriptionContext.Provider
      value={{ isSubscribed, isLoading, currentPackage, packages, purchase, restore, refresh }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
};
