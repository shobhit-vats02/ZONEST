import { router } from 'expo-router';
import { Compass } from 'lucide-react-native';

import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/Controls';
import { Screen } from '@/components/ui/Screen';
import { useTheme } from '@/theme/ThemeContext';

export default function NotFoundScreen() {
  const { colors } = useTheme();
  return (
    <Screen>
      <EmptyState
        icon={<Compass size={28} color={colors.primary} />}
        title="This page wandered off"
        message="The link you opened doesn’t match anything in ZONEST. Head back home and pick up where you left off."
        action={
          <Button
            title="Go home"
            onPress={() => router.replace('/')}
            accessibilityLabel="Go home"
          />
        }
      />
    </Screen>
  );
}
