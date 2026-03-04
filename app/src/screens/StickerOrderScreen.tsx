import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Linking,
} from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import Purchases from 'react-native-purchases';
import type { PurchasesPackage } from 'react-native-purchases';
import { getMyQRs, getStickerFreeStatus, createStickerOrder } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import type { QR } from '../utils/types';

const SIZES = [
  { key: 'small', label: '소형', dim: '5x5cm' },
  { key: 'medium', label: '중형', dim: '7x7cm' },
  { key: 'large', label: '대형', dim: '10x10cm' },
];

interface TagPackage {
  id: string;
  count: number;
  price: number;
  label: string;
  sub: string;
  productId: string | null;
}

const FREE_PACKAGE: TagPackage = {
  id: 'free', count: 1, price: 0, label: '무료 1개', sub: '첫 주문 한정', productId: null,
};

const PAID_PACKAGES: TagPackage[] = [
  { id: 'tag_1', count: 1, price: 1500, label: '1개', sub: '', productId: 'qring_tag_1' },
  { id: 'tag_3', count: 3, price: 2000, label: '3개', sub: '개당 ₩667', productId: 'qring_tag_3' },
  { id: 'tag_5', count: 5, price: 2500, label: '5개', sub: '개당 ₩500', productId: 'qring_tag_5' },
  { id: 'tag_10', count: 10, price: 4000, label: '10개', sub: '개당 ₩400', productId: 'qring_tag_10' },
];

interface SelectedItem {
  size: string;
  quantity: number;
}

export default function StickerOrderScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { phoneNumber } = useAuth();
  const preselectedQrId = route.params?.preselectedQrId;

  const [qrs, setQrs] = useState<QR[]>([]);
  const [selected, setSelected] = useState<Map<number, SelectedItem[]>>(new Map());
  const [hasFreeAvailable, setHasFreeAvailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedPkgId, setSelectedPkgId] = useState<string | null>(null);
  const [rcPackages, setRcPackages] = useState<PurchasesPackage[]>([]);

  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState(() => {
    if (!phoneNumber) return '';
    const d = phoneNumber.replace(/[^0-9]/g, '');
    if (d.length > 7) return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
    if (d.length > 3) return `${d.slice(0, 3)}-${d.slice(3)}`;
    return d;
  });
  const [zipCode, setZipCode] = useState('');
  const [address, setAddress] = useState('');
  const [addressDetail, setAddressDetail] = useState('');
  const scrollRef = useRef<ScrollView>(null);

  const allPackages = hasFreeAvailable ? [FREE_PACKAGE, ...PAID_PACKAGES] : PAID_PACKAGES;
  const currentPkg = allPackages.find(p => p.id === selectedPkgId) || null;
  const maxTags = currentPkg?.count || 0;
  const totalStickers = Array.from(selected.values()).reduce(
    (sum, items) => sum + items.reduce((s, i) => s + i.quantity, 0), 0
  );

  useFocusEffect(useCallback(() => { loadData(); }, []));

  useEffect(() => { loadRCPackages(); }, []);

  const loadData = async () => {
    try {
      const [qrData, freeData] = await Promise.all([getMyQRs(), getStickerFreeStatus()]);
      setQrs(qrData.qrs);
      setHasFreeAvailable(freeData.has_free_available);

      if (preselectedQrId && qrData.qrs.find((q: QR) => q.id === preselectedQrId)) {
        const pkgId = freeData.has_free_available ? 'free' : 'tag_1';
        setSelectedPkgId(pkgId);
        setSelected(new Map([[preselectedQrId, [{ size: 'medium', quantity: 1 }]]]));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadRCPackages = async () => {
    try {
      const offerings = await Purchases.getOfferings();
      const tagsOffering = offerings.all['tags'];
      if (tagsOffering) {
        setRcPackages(tagsOffering.availablePackages);
      }
    } catch (err) {
      console.error('Load tag offerings error:', err);
    }
  };

  const selectPackage = (pkgId: string) => {
    if (pkgId === selectedPkgId) return;
    setSelectedPkgId(pkgId);
    setSelected(new Map());
  };

  const toggleQR = (qr: QR) => {
    if (!currentPkg) {
      Alert.alert('알림', '먼저 패키지를 선택해주세요.');
      return;
    }
    const next = new Map(selected);
    if (next.has(qr.id)) {
      next.delete(qr.id);
    } else {
      if (totalStickers >= maxTags) {
        Alert.alert('알림', `선택한 패키지는 최대 ${maxTags}개까지 주문 가능합니다.`);
        return;
      }
      next.set(qr.id, [{ size: 'medium', quantity: 1 }]);
    }
    setSelected(next);
  };

  const updateSize = (qrId: number, idx: number, size: string) => {
    const next = new Map(selected);
    const items = next.get(qrId);
    if (items) {
      const updated = [...items];
      updated[idx] = { ...updated[idx], size };
      next.set(qrId, updated);
      setSelected(next);
    }
  };

  const updateQuantity = (qrId: number, idx: number, delta: number) => {
    const next = new Map(selected);
    const items = next.get(qrId);
    if (items) {
      const updated = [...items];
      const newQty = updated[idx].quantity + delta;
      if (newQty < 1) return;
      const otherTotal = totalStickers - updated[idx].quantity;
      if (otherTotal + newQty > maxTags) return;
      updated[idx] = { ...updated[idx], quantity: newQty };
      next.set(qrId, updated);
      setSelected(next);
    }
  };

  const addSizeEntry = (qrId: number) => {
    if (totalStickers >= maxTags) {
      Alert.alert('알림', `선택한 패키지는 최대 ${maxTags}개까지 주문 가능합니다.`);
      return;
    }
    const next = new Map(selected);
    const items = next.get(qrId);
    if (items) {
      // Pick a size not yet used, fallback to 'small'
      const usedSizes = items.map(i => i.size);
      const available = SIZES.filter(s => !usedSizes.includes(s.key));
      const newSize = available.length > 0 ? available[0].key : 'small';
      next.set(qrId, [...items, { size: newSize, quantity: 1 }]);
      setSelected(next);
    }
  };

  const removeSizeEntry = (qrId: number, idx: number) => {
    const next = new Map(selected);
    const items = next.get(qrId);
    if (items && items.length > 1) {
      const updated = items.filter((_, i) => i !== idx);
      next.set(qrId, updated);
      setSelected(next);
    }
  };

  const handleSubmit = async () => {
    if (!currentPkg) {
      Alert.alert('알림', '패키지를 선택해주세요.');
      return;
    }
    if (selected.size === 0) {
      Alert.alert('알림', 'QR을 선택해주세요.');
      return;
    }
    if (!recipientName.trim() || !recipientPhone.trim() || !zipCode.trim() || !address.trim()) {
      Alert.alert('알림', '배송 정보를 입력해주세요.');
      return;
    }
    const phoneDigits = recipientPhone.replace(/[^0-9]/g, '');
    if (!/^01[0-9]{8,9}$/.test(phoneDigits)) {
      Alert.alert('알림', '올바른 연락처를 입력해주세요.');
      return;
    }

    setSubmitting(true);
    try {
      // IAP purchase for paid packages
      if (currentPkg.productId) {
        const rcPkg = rcPackages.find(p => p.product.identifier === currentPkg.productId);
        if (!rcPkg) {
          Alert.alert('오류', '결제 상품을 불러올 수 없습니다. 잠시 후 다시 시도해주세요.');
          setSubmitting(false);
          return;
        }
        await Purchases.purchasePackage(rcPkg);
      }

      // Create server order
      const items = Array.from(selected.entries()).flatMap(([qr_id, entries]) =>
        entries.map(item => ({
          qr_id,
          size: item.size,
          quantity: item.quantity,
        }))
      );

      await createStickerOrder(items, {
        recipient_name: recipientName.trim(),
        recipient_phone: recipientPhone.trim(),
        zip_code: zipCode.trim(),
        address: address.trim(),
        address_detail: addressDetail.trim(),
      }, {
        package_id: currentPkg.id,
        total_price: currentPkg.price,
      });

      Alert.alert('주문 완료', '태그 주문이 접수되었습니다.\n배송까지 3~5일 소요됩니다.', [
        { text: '확인', onPress: () => navigation.goBack() },
      ]);
    } catch (err: any) {
      if (err.userCancelled) {
        setSubmitting(false);
        return;
      }
      Alert.alert('오류', err.message || '주문에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1a73e8" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <ScrollView
        ref={scrollRef}
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* Package Selection */}
        <Text style={styles.sectionTitle}>패키지 선택</Text>
        <View style={styles.packageGrid}>
          {allPackages.map((pkg) => (
            <TouchableOpacity
              key={pkg.id}
              style={[styles.packageCard, selectedPkgId === pkg.id && styles.packageCardActive]}
              onPress={() => selectPackage(pkg.id)}
              activeOpacity={0.7}
            >
              <Text style={[styles.packageCount, selectedPkgId === pkg.id && styles.packageCountActive]}>
                {pkg.label}
              </Text>
              <Text style={[styles.packagePrice, selectedPkgId === pkg.id && styles.packagePriceActive]}>
                {pkg.price > 0 ? `₩${pkg.price.toLocaleString()}` : '무료'}
              </Text>
              {pkg.sub ? (
                <Text style={[styles.packageSub, selectedPkgId === pkg.id && styles.packageSubActive]}>
                  {pkg.sub}
                </Text>
              ) : null}
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity
          onPress={() => Linking.openURL('mailto:cubby9739@gmail.com?subject=태그 대량 주문 문의')}
          activeOpacity={0.6}
        >
          <Text style={styles.bulkText}>10개 이상 대량 주문은 문의해주세요</Text>
        </TouchableOpacity>

        {/* QR Selection */}
        {currentPkg && (
          <>
            <Text style={styles.sectionTitle}>
              태그로 인쇄할 QR 선택 ({totalStickers}/{maxTags}개)
            </Text>
            <View style={styles.section}>
              {qrs.map((qr) => {
                const isSelected = selected.has(qr.id);
                const items = selected.get(qr.id);
                return (
                  <View key={qr.id}>
                    <TouchableOpacity
                      style={[styles.qrRow, isSelected && styles.qrRowSelected]}
                      onPress={() => toggleQR(qr)}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.checkbox, isSelected && styles.checkboxChecked]}>
                        {isSelected && <Text style={styles.checkmark}>✓</Text>}
                      </View>
                      <View style={styles.qrInfo}>
                        <Text style={styles.qrLabel}>{qr.label}</Text>
                      </View>
                    </TouchableOpacity>

                    {isSelected && items && items.map((item, idx) => (
                      <View key={idx} style={styles.itemOptions}>
                        {items.length > 1 && (
                          <View style={styles.entryHeader}>
                            <Text style={styles.entryNum}>{idx + 1}</Text>
                            <TouchableOpacity onPress={() => removeSizeEntry(qr.id, idx)}>
                              <Text style={styles.removeEntry}>삭제</Text>
                            </TouchableOpacity>
                          </View>
                        )}
                        <View style={styles.sizeRow}>
                          {SIZES.map((s) => (
                            <TouchableOpacity
                              key={s.key}
                              style={[styles.sizeBtn, item.size === s.key && styles.sizeBtnActive]}
                              onPress={() => updateSize(qr.id, idx, s.key)}
                            >
                              <Text style={[styles.sizeBtnText, item.size === s.key && styles.sizeBtnTextActive]}>
                                {s.label}
                              </Text>
                              <Text style={[styles.sizeDim, item.size === s.key && styles.sizeDimActive]}>
                                {s.dim}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                        {maxTags > 1 && (
                          <View style={styles.qtyRow}>
                            <Text style={styles.qtyLabel}>수량</Text>
                            <View style={styles.stepper}>
                              <TouchableOpacity style={styles.stepBtn} onPress={() => updateQuantity(qr.id, idx, -1)}>
                                <Text style={styles.stepBtnText}>-</Text>
                              </TouchableOpacity>
                              <Text style={styles.qtyValue}>{item.quantity}</Text>
                              <TouchableOpacity style={styles.stepBtn} onPress={() => updateQuantity(qr.id, idx, 1)}>
                                <Text style={styles.stepBtnText}>+</Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        )}
                      </View>
                    ))}

                    {isSelected && items && items.length < SIZES.length && maxTags > 1 && (
                      <TouchableOpacity
                        style={styles.addEntryBtn}
                        onPress={() => addSizeEntry(qr.id)}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.addEntryText}>+ 다른 사이즈 추가</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })}
            </View>
          </>
        )}

        {/* Order Summary */}
        {currentPkg && selected.size > 0 && (
          <>
            <Text style={styles.sectionTitle}>주문 내역</Text>
            <View style={styles.section}>
              {Array.from(selected.entries()).map(([qrId, items]) => {
                const qr = qrs.find(q => q.id === qrId);
                return items.map((item, idx) => {
                  const sizeInfo = SIZES.find(s => s.key === item.size);
                  return (
                    <View key={`${qrId}-${idx}`} style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>{qr?.label}</Text>
                      <Text style={styles.summaryDetail}>
                        {sizeInfo?.label} ({sizeInfo?.dim}) x {item.quantity}장
                      </Text>
                    </View>
                  );
                });
              })}
              <View style={styles.divider} />
              <View style={styles.summaryRow}>
                <Text style={styles.totalLabel}>합계 ({totalStickers}장)</Text>
                <Text style={styles.totalValue}>
                  {currentPkg.price > 0 ? `₩${currentPkg.price.toLocaleString()}` : '무료'}
                </Text>
              </View>
            </View>
          </>
        )}

        {/* Shipping */}
        {currentPkg && (
          <>
            <Text style={styles.sectionTitle}>배송 정보</Text>
            <View style={styles.section}>
              <TextInput
                style={styles.input}
                placeholder="수령인"
                placeholderTextColor="#bbb"
                value={recipientName}
                onChangeText={setRecipientName}
                onFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 300)}
              />
              <TextInput
                style={styles.input}
                placeholder="연락처 (010-0000-0000)"
                placeholderTextColor="#bbb"
                keyboardType="phone-pad"
                value={recipientPhone}
                onChangeText={(text) => {
                  const digits = text.replace(/[^0-9]/g, '').substring(0, 11);
                  let formatted = digits;
                  if (digits.length > 3 && digits.length <= 7) {
                    formatted = `${digits.slice(0, 3)}-${digits.slice(3)}`;
                  } else if (digits.length > 7) {
                    formatted = `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
                  }
                  setRecipientPhone(formatted);
                }}
                maxLength={13}
                onFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 300)}
              />
              <TextInput
                style={styles.input}
                placeholder="우편번호 (5자리)"
                placeholderTextColor="#bbb"
                keyboardType="number-pad"
                value={zipCode}
                onChangeText={(t) => setZipCode(t.replace(/[^0-9]/g, ''))}
                maxLength={5}
                onFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 300)}
              />
              <TextInput
                style={styles.input}
                placeholder="주소"
                placeholderTextColor="#bbb"
                value={address}
                onChangeText={setAddress}
                onFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 300)}
              />
              <TextInput
                style={[styles.input, styles.inputLast]}
                placeholder="상세주소 (선택)"
                placeholderTextColor="#bbb"
                value={addressDetail}
                onChangeText={setAddressDetail}
                onFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 300)}
              />
            </View>
          </>
        )}

        {/* Submit */}
        {currentPkg && (
          <TouchableOpacity
            style={[styles.submitBtn, (submitting || selected.size === 0) && { opacity: 0.5 }]}
            onPress={handleSubmit}
            disabled={submitting || selected.size === 0}
            activeOpacity={0.8}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitText}>
                {currentPkg.price > 0
                  ? `₩${currentPkg.price.toLocaleString()} 결제하기`
                  : '주문하기 (무료)'}
              </Text>
            )}
          </TouchableOpacity>
        )}

        <View style={{ height: 120 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  content: { padding: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  sectionTitle: {
    fontSize: 13, fontWeight: '600', color: '#999',
    marginBottom: 8, marginTop: 20, marginLeft: 4,
  },
  section: {
    backgroundColor: '#fff', borderRadius: 10, padding: 16,
  },

  // Package Grid
  packageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  packageCard: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: '#eee',
    alignItems: 'center',
  },
  packageCardActive: {
    borderColor: '#1a73e8',
    backgroundColor: '#f0f6ff',
  },
  packageCount: {
    fontSize: 17, fontWeight: '700', color: '#1a1a1a',
  },
  packageCountActive: { color: '#1a73e8' },
  packagePrice: {
    fontSize: 15, fontWeight: '600', color: '#666', marginTop: 4,
  },
  packagePriceActive: { color: '#1a73e8' },
  packageSub: {
    fontSize: 11, color: '#999', marginTop: 2,
  },
  packageSubActive: { color: '#5a9cf0' },
  bulkText: {
    fontSize: 13, color: '#1a73e8', textAlign: 'center',
    marginTop: 4, marginBottom: 4,
  },

  // QR Selection
  qrRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: '#f0f0f0',
  },
  qrRowSelected: {},
  checkbox: {
    width: 22, height: 22, borderRadius: 6, borderWidth: 1.5,
    borderColor: '#ddd', alignItems: 'center', justifyContent: 'center', marginRight: 12,
  },
  checkboxChecked: { backgroundColor: '#1a73e8', borderColor: '#1a73e8' },
  checkmark: { color: '#fff', fontSize: 13, fontWeight: '700' },
  qrInfo: { flex: 1 },
  qrLabel: { fontSize: 15, fontWeight: '600', color: '#1a1a1a' },

  // Item Options
  itemOptions: {
    paddingLeft: 34, paddingBottom: 12, paddingTop: 8,
  },
  entryHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: 6,
  },
  entryNum: { fontSize: 12, fontWeight: '600', color: '#999' },
  removeEntry: { fontSize: 12, color: '#e74c3c', fontWeight: '500' },
  addEntryBtn: {
    paddingLeft: 34, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: '#f0f0f0',
  },
  addEntryText: { fontSize: 13, color: '#1a73e8', fontWeight: '600' },
  sizeRow: { flexDirection: 'row', gap: 8 },
  sizeBtn: {
    flex: 1, paddingVertical: 10, borderRadius: 8,
    backgroundColor: '#f5f5f5', alignItems: 'center',
  },
  sizeBtnActive: { backgroundColor: '#1a73e8' },
  sizeBtnText: { fontSize: 13, fontWeight: '600', color: '#666' },
  sizeBtnTextActive: { color: '#fff' },
  sizeDim: { fontSize: 11, color: '#999', marginTop: 2 },
  sizeDimActive: { color: 'rgba(255,255,255,0.7)' },

  qtyRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginTop: 10,
  },
  qtyLabel: { fontSize: 14, color: '#666', fontWeight: '500' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepBtn: {
    width: 32, height: 32, borderRadius: 8, backgroundColor: '#f0f0f0',
    alignItems: 'center', justifyContent: 'center',
  },
  stepBtnText: { fontSize: 18, fontWeight: '600', color: '#444' },
  qtyValue: { fontSize: 16, fontWeight: '700', color: '#1a1a1a', minWidth: 24, textAlign: 'center' },

  // Summary
  summaryRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 6,
  },
  summaryLabel: { fontSize: 14, fontWeight: '600', color: '#1a1a1a' },
  summaryDetail: { fontSize: 13, color: '#666' },
  divider: { height: 1, backgroundColor: '#f0f0f0', marginVertical: 8 },
  totalLabel: { fontSize: 15, fontWeight: '700', color: '#1a1a1a' },
  totalValue: { fontSize: 17, fontWeight: '700', color: '#1a73e8' },

  // Shipping
  input: {
    backgroundColor: '#f7f7f8', borderRadius: 10, padding: 14,
    fontSize: 15, color: '#1a1a1a', borderWidth: 1, borderColor: '#eee',
    marginBottom: 10,
  },
  inputLast: { marginBottom: 0 },

  // Submit
  submitBtn: {
    backgroundColor: '#1a73e8', paddingVertical: 16, borderRadius: 12,
    alignItems: 'center', marginTop: 24,
  },
  submitText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
