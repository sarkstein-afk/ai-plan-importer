import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { colors } from '../theme';

type Props = {
  title: string;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'ghost' | 'danger';
  onPress: () => void;
};

export function LoadingButton({ title, loading, disabled, variant = 'primary', onPress }: Props) {
  return (
    <Pressable style={[styles.button, styles[variant], disabled && styles.disabled]} disabled={disabled || loading} onPress={onPress}>
      {loading ? <ActivityIndicator color={variant === 'primary' ? '#fff' : colors.primary} /> : <Text style={[styles.text, variant === 'ghost' && styles.ghostText, variant === 'danger' && styles.dangerText]}>{title}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 52, borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  primary: { backgroundColor: colors.primary },
  ghost: { backgroundColor: colors.primarySoft },
  danger: { backgroundColor: colors.dangerSoft },
  disabled: { opacity: 0.55 },
  text: { color: '#fff', fontSize: 16, fontWeight: '800' },
  ghostText: { color: colors.primaryDark },
  dangerText: { color: colors.danger },
});
