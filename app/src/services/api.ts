import * as SecureStore from 'expo-secure-store';

const BASE_URL = __DEV__ ? 'http://localhost:3000' : 'https://qring.co.kr';
const API_URL = `${BASE_URL}/api`;

let onUnauthorized: (() => void) | null = null;

export const setOnUnauthorized = (callback: () => void) => {
  onUnauthorized = callback;
};

const getToken = async (): Promise<string | null> => {
  return SecureStore.getItemAsync('token');
};

const request = async (path: string, options: RequestInit = {}) => {
  const token = await getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json();
  if (res.status === 401 && !path.startsWith('/auth/')) {
    await SecureStore.deleteItemAsync('token');
    onUnauthorized?.();
  }
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
};

// Auth
export const register = (phone_number: string, password: string) =>
  request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ phone_number, password }),
  });

export const login = (phone_number: string, password: string) =>
  request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ phone_number, password }),
  });

// QR
export const createQR = (label?: string, rc_user_id?: string) =>
  request('/qr/create', {
    method: 'POST',
    body: JSON.stringify({ label, rc_user_id }),
  });

export const getMyQRs = () =>
  request('/qr/mine');

export const updateQRLabel = (qrId: number, label: string) =>
  request(`/qr/${qrId}/label`, {
    method: 'PUT',
    body: JSON.stringify({ label }),
  });

export const deleteQR = (qrId: number) =>
  request(`/qr/${qrId}`, { method: 'DELETE' });

export const updateQRStyle = (qrId: number, qr_color: string, center_text: string | null) =>
  request(`/qr/${qrId}/style`, {
    method: 'PUT',
    body: JSON.stringify({ qr_color, center_text }),
  });

// Calls
export const getCalls = (qrId?: number) =>
  request(qrId ? `/calls?qr_id=${qrId}` : '/calls');

export const updateMemo = (callId: number, memo: string) =>
  request(`/calls/${callId}/memo`, {
    method: 'PUT',
    body: JSON.stringify({ memo }),
  });

// Images
export const uploadImages = async (callId: number, uris: string[]) => {
  const token = await getToken();
  const formData = new FormData();

  uris.forEach((uri, i) => {
    formData.append('images', {
      uri,
      name: `image_${i}.jpg`,
      type: 'image/jpeg',
    } as any);
  });

  const res = await fetch(`${API_URL}/calls/${callId}/images`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Upload failed');
  return data;
};

export const getImageUrl = (path: string) => {
  return `${BASE_URL}${path}`;
};

// Delete
export const deleteMemo = (callId: number) =>
  request(`/calls/${callId}/memo`, { method: 'DELETE' });

export const deleteImage = (imageId: number) =>
  request(`/calls/images/${imageId}`, { method: 'DELETE' });

// Block
export const blockNumber = (qrId: number, phoneNumber: string) =>
  request('/block', {
    method: 'POST',
    body: JSON.stringify({ qr_id: qrId, phone_number: phoneNumber }),
  });

export const blockByIp = (qrId: number, ipAddress: string) =>
  request('/block', {
    method: 'POST',
    body: JSON.stringify({ qr_id: qrId, ip_address: ipAddress, block_type: 'ip' }),
  });

export const unblockNumber = (blockId: number) =>
  request(`/block/${blockId}`, { method: 'DELETE' });

export const getBlockedNumbers = (qrId?: number) =>
  request(qrId ? `/block?qr_id=${qrId}` : '/block');

// Account
export const deleteAccount = () =>
  request('/auth/account', { method: 'DELETE' });

// Recording
export const getRecordingUrl = async (callId: number): Promise<string> => {
  const token = await getToken();
  return `${API_URL}/calls/${callId}/recording?token=${token}`;
};

// Subscription
export const getSubscriptionStatus = () =>
  request('/subscription/status');

// Sticker Orders
export const getStickerFreeStatus = () =>
  request('/sticker/free-status');

export const createStickerOrder = (
  items: { qr_id: number; size: string; quantity: number }[],
  shipping: {
    recipient_name: string;
    recipient_phone: string;
    zip_code: string;
    address: string;
    address_detail: string;
  },
  packageInfo?: { package_id: string; total_price: number }
) =>
  request('/sticker/order', {
    method: 'POST',
    body: JSON.stringify({ items, shipping, ...packageInfo }),
  });

export const getStickerOrders = () =>
  request('/sticker/orders');
