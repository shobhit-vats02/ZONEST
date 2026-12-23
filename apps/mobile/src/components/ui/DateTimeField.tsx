import DateTimePicker from '@react-native-community/datetimepicker';
import { CalendarClock } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing } from '@/theme/tokens';

import { Button } from './Button';
import { ZText } from './ZText';

interface DateTimeFieldProps {
  label: string;
  value: Date | null;
  mode: 'date' | 'time' | 'datetime';
  onChange: (date: Date) => void;
  minimumDate?: Date;
  error?: string | null;
  placeholder?: string;
  accessibilityLabel?: string;
}

function formatValue(value: Date, mode: DateTimeFieldProps['mode']): string {
  const datePart = value.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const timePart = value.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  if (mode === 'date') return datePart;
  if (mode === 'time') return timePart;
  return `${datePart} · ${timePart}`;
}

/** Native date/time picker field (Android dialog, iOS inline + Done). */
export function DateTimeField({
  label,
  value,
  mode,
  onChange,
  minimumDate,
  error,
  placeholder,
  accessibilityLabel,
}: DateTimeFieldProps) {
  const { colors } = useTheme();
  const [show, setShow] = useState(false);

  return (
    <View style={{ gap: spacing.sm }}>
      <ZText variant="label">{label}</ZText>
      <Pressable
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityRole="button"
        onPress={() => setShow((current) => !current)}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          minHeight: 56,
          paddingHorizontal: spacing.md,
          borderRadius: radius.md,
          backgroundColor: colors.surfaceElevated,
          borderWidth: 1,
          borderColor: error ? colors.error : colors.borderStrong,
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <CalendarClock size={20} color={colors.textMuted} />
        <ZText
          variant="body"
          color={value ? colors.text : colors.textFaint}
          style={{ flex: 1 }}
          numberOfLines={1}
        >
          {value ? formatValue(value, mode) : (placeholder ?? 'Select')}
        </ZText>
      </Pressable>
      {error ? (
        <ZText variant="caption" color={colors.error} accessibilityLiveRegion="polite">
          {error}
        </ZText>
      ) : null}
      {show ? (
        <View style={{ gap: spacing.sm }}>
          <DateTimePicker
            mode={mode}
            value={value ?? new Date()}
            minimumDate={minimumDate}
            onChange={(event, selectedDate) => {
              if (Platform.OS === 'android') setShow(false);
              if (event.type === 'dismissed') return;
              if (selectedDate) onChange(selectedDate);
            }}
          />
          {Platform.OS === 'ios' ? (
            <Button
              title="Done"
              variant="secondary"
              onPress={() => setShow(false)}
              accessibilityLabel="Done picking date and time"
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
