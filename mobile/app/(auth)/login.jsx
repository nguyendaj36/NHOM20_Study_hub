import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { authApi } from '@/api/courseApi';
import { Button, Input } from '@/components/ui';
import { COLORS, SPACING } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';

export default function LoginScreen() {
  const router = useRouter();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const validate = () => {
    const e = {};
    if (!email.trim()) e.email = 'Vui lòng nhập email';
    if (!password) e.password = 'Vui lòng nhập mật khẩu';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleLogin = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      const res = await authApi.login(email.trim(), password);
      await login(res.data.user, res.data.token);
      router.replace('/(tabs)');
    } catch (err) {
      console.log("=== LỖI ĐĂNG NHẬP ===");
      console.log("Mã trạng thái:", err?.response?.status);
      console.log("Chi tiết từ Laravel:", err?.response?.data);
      console.log("Lỗi hệ thống:", err?.message);

      let msg = 'Đăng nhập thất bại, thử lại!';
      if (err?.response?.data?.message) {
        msg = err.response.data.message; 
      } else if (err?.message === 'Network Error') {
        msg = 'Lỗi mạng: Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại IP!'; 
      } else if (err?.message) {
        msg = err.message; 
      }

      Alert.alert('Lỗi đăng nhập', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        
        {/* Hero gradient (Đã thêm nút Quay về trang chủ ở góc trái) */}
        <LinearGradient colors={['#4F46E5', '#06B6D4']} style={styles.hero}>
          
          <TouchableOpacity 
            style={styles.backHomeBtn} 
            onPress={() => router.replace('/(tabs)')}
            activeOpacity={0.8}
          >
            <Ionicons name="home-outline" size={18} color="#fff" />
            <Text style={styles.backHomeText}>Trang chủ</Text>
          </TouchableOpacity>

          <Ionicons name="school" size={64} color="#fff" />
          <Text style={styles.appName}>StudyHub</Text>
          <Text style={styles.heroSub}>Nền tảng học trực tuyến</Text>
        </LinearGradient>

        <View style={styles.form}>
          <Text style={styles.title}>Đăng nhập</Text>
          <Text style={styles.subtitle}>Chào mừng bạn trở lại 👋</Text>

          <Input
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            icon="mail-outline"
            error={errors.email}
            style={{ marginTop: SPACING.md }}
          />

          <View style={styles.passWrapper}>
            <Input
              label="Mật khẩu"
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              secureTextEntry={!showPass}
              icon="lock-closed-outline"
              error={errors.password}
            />
            <TouchableOpacity
              style={styles.eyeBtn}
              onPress={() => setShowPass(!showPass)}
            >
              <Ionicons
                name={showPass ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color={COLORS.textSecondary}
              />
            </TouchableOpacity>
          </View>

          <Button
            title="Đăng nhập"
            onPress={handleLogin}
            loading={loading}
            style={{ marginTop: SPACING.sm }}
          />

          <View style={styles.registerRow}>
            <Text style={styles.registerText}>Chưa có tài khoản? </Text>
            <Link href="/(auth)/register" asChild>
              <TouchableOpacity>
                <Text style={styles.registerLink}>Đăng ký ngay</Text>
              </TouchableOpacity>
            </Link>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { flexGrow: 1 },
  hero: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
    position: 'relative', // Quan trọng để nút back có thể định vị tuyệt đối bên trong
  },
  // CSS cho nút quay về trang chủ
  backHomeBtn: {
    position: 'absolute',
    top: 50, // Căn lề trên (thay đổi tùy theo ý muốn hoặc status bar)
    left: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.25)', // Nền mờ tạo hiệu ứng kính (glassmorphism)
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    zIndex: 10,
  },
  backHomeText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  appName: { color: '#fff', fontSize: 36, fontWeight: '900', marginTop: 12, letterSpacing: 1 },
  heroSub: { color: 'rgba(255,255,255,0.8)', fontSize: 15, marginTop: 4 },
  form: { flex: 1, padding: SPACING.lg },
  title: { color: COLORS.textPrimary, fontSize: 26, fontWeight: '800', marginTop: SPACING.sm },
  subtitle: { color: COLORS.textSecondary, fontSize: 15, marginBottom: SPACING.lg },
  passWrapper: { position: 'relative' },
  eyeBtn: { position: 'absolute', right: SPACING.md, bottom: 30 },
  registerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: SPACING.lg },
  registerText: { color: COLORS.textSecondary, fontSize: 15 },
  registerLink: { color: COLORS.primary, fontSize: 15, fontWeight: '700' },
});