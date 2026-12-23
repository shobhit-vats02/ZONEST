import { View } from 'react-native';

import { ZText } from '@/components/ui/ZText';
import type { CompatibilityResult } from '@/features/roommates/compatibility';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

/** Bar colour by similarity band — colour is never the only signal (score text present). */
function barColor(score: number, colors: ReturnType<typeof useTheme>['colors']): string {
  if (score >= 75) return colors.success;
  if (score >= 50) return colors.primary;
  if (score >= 35) return colors.warning;
  return colors.error;
}

/**
 * The explainable half of a compatibility result: every weighted
 * category with its score and a plain-language reason. Missing
 * categories say so instead of pretending to match.
 */
export function ScoreBreakdown({ result }: { result: CompatibilityResult }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      {result.categories.map((category) => (
        <View key={category.key} style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <ZText variant="bodyMedium">
              {category.label}
              <ZText variant="caption" faint>
                {`  · ${category.weight}%`}
              </ZText>
            </ZText>
            <ZText variant="caption" muted>
              {category.missing ? 'Not compared' : `${category.score}/100`}
            </ZText>
          </View>
          <View
            accessibilityLabel={`${category.label}: ${category.missing ? 'not compared' : `${category.score} out of 100`}`}
            style={{
              height: 8,
              borderRadius: radius.pill,
              backgroundColor: colors.surfaceElevated,
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                width: `${category.missing ? 0 : category.score}%`,
                height: '100%',
                borderRadius: radius.pill,
                backgroundColor: barColor(category.score, colors),
                opacity: category.missing ? 0 : 1,
              }}
            />
          </View>
          <ZText variant="caption" muted>
            {category.note}
          </ZText>
        </View>
      ))}
    </View>
  );
}
