import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Linking,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { login, register } from '../services/api';

export default function LoginScreen({ navigation }: any) {
  const { signIn } = useAuth();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [isRegister, setIsRegister] = useState(false);
  const [loading, setLoading] = useState(false);
  const [agreed, setAgreed] = useState(false);

  const formatPhone = (text: string) => {
    const nums = text.replace(/[^0-9]/g, '').slice(0, 11);
    if (nums.length <= 3) return nums;
    if (nums.length <= 7) return `${nums.slice(0, 3)}-${nums.slice(3)}`;
    return `${nums.slice(0, 3)}-${nums.slice(3, 7)}-${nums.slice(7)}`;
  };

  const handleSubmit = async () => {
    if (!phone || !password) {
      Alert.alert('알림', '전화번호와 비밀번호를 입력해주세요.');
      return;
    }
    if (isRegister && !agreed) {
      Alert.alert('알림', '이용약관 및 개인정보처리방침에 동의해주세요.');
      return;
    }

    setLoading(true);
    try {
      const action = isRegister ? register : login;
      const rawPhone = phone.replace(/-/g, '');
      const { token } = await action(rawPhone, password);
      await signIn(token, rawPhone);
    } catch (err: any) {
      Alert.alert('오류', err.message || '로그인에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.inner}>
          <Text style={styles.title}>QRing</Text>
          <Text style={styles.subtitle}>내 번호를 지키는 스마트 QR</Text>

          <View style={styles.form}>
            <Text style={styles.inputLabel}>전화번호</Text>
            <TextInput
              style={styles.input}
              placeholder="010-1234-5678"
              placeholderTextColor="#bbb"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={(t) => setPhone(formatPhone(t))}
              maxLength={13}
            />

            <Text style={styles.inputLabel}>비밀번호</Text>
            <TextInput
              style={styles.input}
              placeholder="비밀번호를 입력하세요"
              placeholderTextColor="#bbb"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />

            {isRegister && (
              <TouchableOpacity
                style={styles.agreeRow}
                onPress={() => setAgreed(!agreed)}
                activeOpacity={0.7}
              >
                <View style={[styles.checkbox, agreed && styles.checkboxChecked]}>
                  {agreed && <Text style={styles.checkmark}>✓</Text>}
                </View>
                <Text style={styles.agreeText}>
                  <Text
                    style={styles.agreeLink}
                    onPress={() => navigation.navigate('Terms')}
                  >이용약관</Text>
                  {' 및 '}
                  <Text
                    style={styles.agreeLink}
                    onPress={() => navigation.navigate('PrivacyPolicy')}
                  >개인정보처리방침</Text>
                  에 동의합니다.
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.button, loading && { opacity: 0.5 }, isRegister && !agreed && { opacity: 0.5 }]}
              onPress={handleSubmit}
              disabled={loading}
              activeOpacity={0.8}
            >
              <Text style={styles.buttonText}>
                {loading ? '처리 중...' : isRegister ? '회원가입' : '로그인'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setIsRegister(!isRegister)}>
              <Text style={styles.switchText}>
                {isRegister ? '이미 계정이 있으신가요? 로그인' : '계정이 없으신가요? 회원가입'}
              </Text>
            </TouchableOpacity>

            {!isRegister && (
              <TouchableOpacity
                onPress={() => Linking.openURL('mailto:cubby9739@gmail.com?subject=QRing 비밀번호 찾기&body=가입 전화번호: ')}
                style={styles.forgotBtn}
              >
                <Text style={styles.forgotText}>비밀번호를 잊으셨나요?</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  flex: { flex: 1 },
  inner: { flex: 1, justifyContent: 'center', paddingHorizontal: 28 },
  title: {
    fontSize: 32, fontWeight: '800', color: '#1a1a1a', letterSpacing: -1,
  },
  subtitle: {
    fontSize: 14, color: '#999', marginTop: 6, marginBottom: 40,
  },
  form: {},
  inputLabel: { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 6, marginLeft: 2 },
  input: {
    backgroundColor: '#f7f7f8', borderRadius: 10, padding: 15, fontSize: 16, color: '#1a1a1a',
    marginBottom: 16, borderWidth: 1, borderColor: '#eee',
  },
  button: {
    backgroundColor: '#1a73e8', padding: 16, borderRadius: 10, alignItems: 'center', marginTop: 8,
  },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  switchText: {
    textAlign: 'center', color: '#1a73e8', marginTop: 24, fontSize: 14, fontWeight: '500',
  },
  forgotBtn: { marginTop: 16, alignItems: 'center' },
  forgotText: { color: '#999', fontSize: 13 },
  agreeRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12, marginBottom: 4 },
  checkbox: {
    width: 20, height: 20, borderRadius: 4, borderWidth: 1.5, borderColor: '#ccc',
    alignItems: 'center', justifyContent: 'center', marginRight: 8,
  },
  checkboxChecked: { backgroundColor: '#1a73e8', borderColor: '#1a73e8' },
  checkmark: { color: '#fff', fontSize: 13, fontWeight: '700' },
  agreeText: { fontSize: 13, color: '#555', flex: 1 },
  agreeLink: { color: '#1a73e8', textDecorationLine: 'underline' },
});
